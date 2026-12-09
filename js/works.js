document.addEventListener("DOMContentLoaded", () => {
  initWorksList();
  initLightbox();
});

// ============================================
// 実績一覧ページ（写真・動画セクションごとの「もっと見る」）
// ============================================
function initWorksList() {
  const sections = Array.from(document.querySelectorAll(".works-section"));
  if (sections.length === 0) return; // このページには一覧が無い

  const PAGE_SIZE = 12;

  // 事業カテゴリはトップページからの ?service= リンクでのみ絞り込む。
  // 該当するカードが1枚も無いパラメータは無視して、全件表示に戻す。
  const requestedService = new URL(window.location.href).searchParams.get("service");
  const allCards = Array.from(document.querySelectorAll(".work-card"));
  const currentService =
    requestedService && allCards.some((card) => card.dataset.service === requestedService)
      ? requestedService
      : "all";

  sections.forEach((section) => {
    const cards = Array.from(section.querySelectorAll(".work-card"));
    const emptyMessage = section.querySelector(".works-empty");
    const countLabel = section.querySelector(".works-count");
    const loadMoreBtn = section.querySelector(".works-loadmore");

    const matching = cards.filter(
      (card) => currentService === "all" || card.dataset.service === currentService
    );
    let shownCount = PAGE_SIZE;

    function applyFilter() {
      cards.forEach((card) => {
        card.style.display = "none";
      });
      matching.slice(0, shownCount).forEach((card) => {
        card.style.display = "";
      });

      emptyMessage.hidden = matching.length > 0;

      const visibleCount = Math.min(shownCount, matching.length);
      countLabel.textContent = matching.length > 0 ? `${visibleCount} / ${matching.length}件` : "";

      loadMoreBtn.hidden = visibleCount >= matching.length;
    }

    loadMoreBtn.addEventListener("click", () => {
      shownCount += PAGE_SIZE;
      applyFilter();
    });

    applyFilter();
  });
}

// ============================================
// 案件詳細ページ（ライトボックス）
// ============================================
function initLightbox() {
  const lightbox = document.getElementById("lightbox");
  const gallery = document.getElementById("workGallery");
  if (!lightbox || !gallery) return; // このページにはギャラリーが無い

  const img = document.getElementById("lightboxImg");
  const caption = document.getElementById("lightboxCaption");
  const closeBtn = document.getElementById("lightboxClose");
  const prevBtn = document.getElementById("lightboxPrev");
  const nextBtn = document.getElementById("lightboxNext");

  const photos = Array.from(gallery.querySelectorAll(".work-gallery__img"));
  let currentIndex = -1;

  function openAt(index) {
    currentIndex = (index + photos.length) % photos.length;
    const photo = photos[currentIndex];
    img.src = photo.dataset.lightboxSrc || photo.src;
    caption.textContent = photo.dataset.lightboxCaption || "";
    lightbox.classList.add("is-open");
  }

  function close() {
    lightbox.classList.remove("is-open");
    img.src = "";
  }

  photos.forEach((photo, index) => {
    photo.addEventListener("click", () => openAt(index));
  });

  closeBtn.addEventListener("click", close);
  prevBtn.addEventListener("click", () => openAt(currentIndex - 1));
  nextBtn.addEventListener("click", () => openAt(currentIndex + 1));

  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) close();
  });

  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    if (e.key === "ArrowLeft") openAt(currentIndex - 1);
    if (e.key === "ArrowRight") openAt(currentIndex + 1);
  });

  // スワイプ操作（左右フリックで前後の写真へ）
  let touchStartX = null;
  lightbox.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  });
  lightbox.addEventListener("touchend", (e) => {
    if (touchStartX === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    const SWIPE_THRESHOLD = 40;
    if (deltaX > SWIPE_THRESHOLD) openAt(currentIndex - 1);
    else if (deltaX < -SWIPE_THRESHOLD) openAt(currentIndex + 1);
    touchStartX = null;
  });
}
