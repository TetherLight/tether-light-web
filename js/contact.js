// お問い合わせフォーム（contact.html）の送信まわり。
// CSPでインラインスクリプトを禁止しているため、HTMLに直接書かず別ファイルにしている。
// 送信後は同じ階層の thanks.html に戻す
document.getElementById("formNext").value =
  window.location.origin + window.location.pathname.replace(/[^/]*$/, "thanks.html");

var categorySelect = document.getElementById("category");
var subjectField = document.getElementById("formSubject");
function updateSubject() {
  subjectField.value = "Webサイトお問い合わせ（" + categorySelect.value + "）";
}
categorySelect.addEventListener("change", updateSubject);

var form = document.getElementById("contactForm");

form.addEventListener("submit", function () {
  var btn = document.getElementById("submitBtn");
  btn.disabled = true;
  btn.textContent = "送信中...";
});
