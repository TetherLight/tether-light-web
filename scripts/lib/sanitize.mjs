// microCMSのリッチエディタ本文を、許可したタグ・属性だけに絞って組み立て直す。
// 正規表現で危険な部分を消すのではなく、入力を読み取って出力を作り直す方式にしている。
// 出力に含まれるタグはすべてここで生成したものになり、本文中の "<" はエスケープされるため、
// 読み取りが想定外の入力に当たっても、残るのは文字列だけになる。

/** Iframelyの埋め込み（microCMSの「埋め込み」機能が出力する）で読み込むスクリプト。 */
export const IFRAMELY_SCRIPT_URL = "https://iframely.net/embed.js";
const IFRAMELY_SCRIPT_TAG = `<script async src="${IFRAMELY_SCRIPT_URL}" charset="utf-8"></script>`;
const IFRAMELY_DATA_URL_PREFIX = "https://iframely.net/api/iframe?";

const ALLOWED_TAGS = new Set(
  (
    "a b blockquote br code div em figcaption figure h1 h2 h3 h4 h5 h6 hr i img li mark ol p pre " +
    "s span strong sub sup table tbody td tfoot th thead tr u ul"
  ).split(" ")
);

const VOID_TAGS = new Set(["br", "hr", "img"]);

/** タグごと中身も捨てる要素。中身を文字として残すと、コードがそのまま表示されてしまう。 */
const DROP_WITH_CONTENT = new Set(
  (
    "script style iframe object embed template noscript noembed noframes " +
    "textarea title xmp plaintext svg math"
  ).split(" ")
);

const GLOBAL_ATTRS = new Set(["class", "style"]);
const TAG_ATTRS = {
  a: new Set(["href", "target", "rel", "data-iframely-url"]),
  img: new Set(["src", "alt", "width", "height", "loading"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan", "scope"]),
  h1: new Set(["id"]),
  h2: new Set(["id"]),
  h3: new Set(["id"]),
  h4: new Set(["id"]),
  h5: new Set(["id"]),
  h6: new Set(["id"]),
};

/**
 * http(s)・mailto・tel と相対パスだけを通す。
 * "java&#115;cript:" や "javascript&colon;" のように文字参照で書かれたスキームも、
 * 最初の / ? # より前に ":" か "&" があれば弾くことで止めている。
 */
function isSafeUrl(value) {
  const trimmed = value.trim();
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return true;
  const beforePath = trimmed.split(/[/?#]/, 1)[0];
  return !/[:&]/.test(beforePath);
}

function isSafeStyle(value) {
  return !/url\s*\(|expression|behavior|-moz-binding|@import|javascript:|[\\&]/i.test(value);
}

function isAllowedAttr(tag, name, value) {
  if (!GLOBAL_ATTRS.has(name) && !TAG_ATTRS[tag]?.has(name)) return false;
  if (name === "href" || name === "src") return isSafeUrl(value);
  if (name === "style") return isSafeStyle(value);
  if (name === "id") return /^[\w-]+$/.test(value);
  if (name === "data-iframely-url") return value.startsWith(IFRAMELY_DATA_URL_PREFIX);
  return true;
}

// 属性値の文字参照（&amp; など）は元の表記のまま残す。
function escapeAttrValue(value) {
  return value.replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * html の start（タグ名の直後）から属性を読み、閉じの ">" の次の位置とともに返す。
 * ">" が見つからなければ null を返す（呼び出し側で残りを捨てる）。
 */
function readAttrs(html, start) {
  const attrs = [];
  let i = start;
  while (i < html.length) {
    while (i < html.length && /[\s/]/.test(html[i])) i++;
    if (i >= html.length) return null;
    if (html[i] === ">") return { attrs, next: i + 1 };

    const nameStart = i;
    i++; // 先頭の "=" も属性名の一部として読む（HTMLの仕様と同じ扱い）
    while (i < html.length && !/[\s/>=]/.test(html[i])) i++;
    const name = html.slice(nameStart, i).toLowerCase();

    while (i < html.length && /\s/.test(html[i])) i++;
    let value = "";
    if (html[i] === "=") {
      i++;
      while (i < html.length && /\s/.test(html[i])) i++;
      const quote = html[i];
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, i + 1);
        if (close === -1) return null;
        value = html.slice(i + 1, close);
        i = close + 1;
      } else {
        const valueStart = i;
        while (i < html.length && !/[\s>]/.test(html[i])) i++;
        value = html.slice(valueStart, i);
      }
    }
    attrs.push({ name, value });
  }
  return null;
}

/**
 * リッチエディタ本文を無害化する。
 *
 * @param {string} html
 * @returns {{ html: string, removed: string[], usesIframely: boolean }}
 *   removed はビルドログに出すための、取り除いたタグ・属性の一覧
 */
export function sanitizeRichText(html) {
  const source = String(html || "");
  const removed = [];
  let usesIframely = false;
  let out = "";
  let i = 0;

  while (i < source.length) {
    const lt = source.indexOf("<", i);
    if (lt === -1) {
      out += source.slice(i);
      break;
    }
    out += source.slice(i, lt);

    if (source.startsWith("<!--", lt)) {
      const close = source.indexOf("-->", lt + 4);
      i = close === -1 ? source.length : close + 3;
      continue;
    }

    const nameMatch = /^<(\/?)([a-zA-Z][^\s/>]*)/.exec(source.slice(lt, lt + 80));
    if (!nameMatch) {
      // タグとして読めない "<"（<!DOCTYPE や <? も含む）は文字として出す
      out += "&lt;";
      i = lt + 1;
      continue;
    }

    const isClosing = nameMatch[1] === "/";
    const tag = nameMatch[2].toLowerCase();
    const parsed = readAttrs(source, lt + nameMatch[0].length);
    if (!parsed) {
      removed.push(`<${tag}>`);
      break; // タグが閉じていない場合、残りは信頼できないので捨てる
    }
    i = parsed.next;

    if (!isClosing && DROP_WITH_CONTENT.has(tag)) {
      const src = parsed.attrs.find((a) => a.name === "src")?.value;
      if (tag === "script" && src === IFRAMELY_SCRIPT_URL) {
        out += IFRAMELY_SCRIPT_TAG;
        usesIframely = true;
      } else {
        removed.push(`<${tag}>`);
      }
      const closeMatch = new RegExp(`</${tag}[\\s/>]`, "i").exec(source.slice(i));
      if (!closeMatch) break;
      const closeEnd = source.indexOf(">", i + closeMatch.index);
      if (closeEnd === -1) break;
      i = closeEnd + 1;
      continue;
    }

    if (!ALLOWED_TAGS.has(tag)) {
      if (!isClosing && !DROP_WITH_CONTENT.has(tag)) removed.push(`<${tag}>`);
      continue; // タグだけ外し、中の文字は残す
    }

    if (isClosing) {
      if (!VOID_TAGS.has(tag)) out += `</${tag}>`;
      continue;
    }

    let attrsHtml = "";
    let opensNewTab = false;
    const seen = new Set();
    for (const { name, value } of parsed.attrs) {
      if (seen.has(name)) continue; // 重複時はブラウザと同じく最初の値を採用する
      seen.add(name);
      if (!isAllowedAttr(tag, name, value)) {
        removed.push(`<${tag} ${name}>`);
        continue;
      }
      if (name === "rel") continue; // target の有無に合わせて下で出力し直す
      if (name === "target") opensNewTab = true;
      attrsHtml += ` ${name}="${escapeAttrValue(value)}"`;
    }
    if (tag === "a") {
      const rel = parsed.attrs.find((a) => a.name === "rel")?.value || "";
      const relParts = new Set(rel.split(/\s+/).filter(Boolean));
      if (opensNewTab) {
        relParts.add("noopener");
        relParts.add("noreferrer");
      }
      if (relParts.size > 0) attrsHtml += ` rel="${escapeAttrValue([...relParts].join(" "))}"`;
    }
    out += `<${tag}${attrsHtml}>`;
  }

  return { html: out, removed, usesIframely };
}
