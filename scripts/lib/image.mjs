// microCMSの画像フィールド { url, width, height } を扱うヘルパー。
// microCMSの画像は URL に "?w=" 等のクエリパラメータを付けるだけでリサイズできる
// （画像処理ライブラリ不要）。

/**
 * 画像URLはHTML属性にそのまま入れるため、microCMSの配信元以外や、
 * 属性を閉じられる文字を含むものは画像なしとして扱う。
 */
function hasSafeUrl(image) {
  return (
    Boolean(image && image.url) &&
    image.url.startsWith("https://images.microcms-assets.io/") &&
    !/["'<>\s]/.test(image.url)
  );
}

/**
 * 指定した幅にリサイズした画像情報を返す。
 * width/height 属性をレイアウトずれ防止のために計算して含める。
 *
 * @param {{url:string, width:number, height:number}|null|undefined} image
 * @param {number} targetWidth
 */
export function resizeImage(image, targetWidth) {
  if (!hasSafeUrl(image)) return null;
  const height =
    image.width && image.height
      ? Math.round(image.height * (targetWidth / image.width))
      : Math.round(targetWidth * 0.75);
  return {
    url: `${image.url}?w=${targetWidth}`,
    width: targetWidth,
    height,
  };
}

/**
 * 一覧サムネイル用に、指定の幅・高さでクロップしたURLを返す。
 *
 * 既定の中央クロップだと、縦構図の写真を横長に切り出したときに
 * 人物の顔が見切れてしまう。microCMSの画像APIはimgixベースで
 * 顔検出に対応しているため、顔があればそこを基準に切り出す。
 *
 * entropy（情報量の多い領域）は併用しない。主役ではなく単に情報量の多い部分を
 * 選んでしまい、料理写真などで被写体が枠から外れることがあるため。
 * 顔が検出できない写真は中央基準に戻る。
 */
export function cropImage(image, width, height) {
  if (!hasSafeUrl(image)) return null;
  return `${image.url}?w=${width}&h=${height}&fit=crop&crop=faces`;
}

/**
 * 動画URLから埋め込み用の情報を作る。YouTubeとGoogleドライブに対応する。
 * CSPの frame-src に追加する必要があるため、URLと一緒にオリジンも返す。
 *
 * @param {string} rawUrl
 * @returns {{ src: string, origin: string } | null} 対応外の形式なら null
 */
export function videoEmbedUrl(rawUrl) {
  if (!rawUrl) return null;

  const youTubePatterns = [
    /youtu\.be\/([\w-]{11})/,
    /youtube\.com\/watch\?v=([\w-]{11})/,
    /youtube\.com\/embed\/([\w-]{11})/,
    /youtube\.com\/shorts\/([\w-]{11})/,
  ];
  for (const pattern of youTubePatterns) {
    const match = rawUrl.match(pattern);
    if (match) {
      return { src: `https://www.youtube.com/embed/${match[1]}`, origin: "https://www.youtube.com" };
    }
  }

  // Googleドライブは共有URL（/view?usp=sharing）のままでは埋め込めない。
  // 同じファイルIDの /preview が埋め込み用のURLになる。
  // 再生にはファイルが「リンクを知っている全員」に共有されている必要がある。
  const drive = rawUrl.match(/drive\.google\.com\/file\/d\/([\w-]+)/);
  if (drive) {
    return { src: `https://drive.google.com/file/d/${drive[1]}/preview`, origin: "https://drive.google.com" };
  }

  return null;
}
