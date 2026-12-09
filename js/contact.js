// お問い合わせフォーム（contact.html / recruit.html）の送信まわり。
// CSPでインラインスクリプトを禁止しているため、HTMLに直接書かず別ファイルにしている。
// 送信後はどちらのページからでも同じ階層の thanks.html に戻す
document.getElementById("formNext").value =
  window.location.origin + window.location.pathname.replace(/[^/]*$/, "thanks.html");

var categorySelect = document.getElementById("category");
var subjectField = document.getElementById("formSubject");
function updateSubject() {
  subjectField.value = "Webサイトお問い合わせ（" + categorySelect.value + "）";
}
categorySelect.addEventListener("change", updateSubject);

// 採用動画LP（recruit.html）のフォーム、またはLPからのリンク（?category=recruit）では
// 種別を「採用動画のご相談」にしておく
var form = document.getElementById("contactForm");
if (form.dataset.category || new URLSearchParams(window.location.search).get("category") === "recruit") {
  categorySelect.value = form.dataset.category || "採用動画のご相談";
  updateSubject();
}

form.addEventListener("submit", function () {
  var btn = document.getElementById("submitBtn");
  btn.disabled = true;
  btn.textContent = "送信中...";
});
