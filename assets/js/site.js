// Small progressive enhancements. Every page works without this file.
(function () {
  // Header: transparent over the hero, solid once the page scrolls.
  var header = document.querySelector("[data-header]");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-solid", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // Rows: previous/next buttons when a row has more items than fit.
  document.querySelectorAll("[data-row]").forEach(function (viewport) {
    var track = viewport.querySelector(".row__track");
    if (!track) return;
    var label = document.documentElement.lang.indexOf("pt") === 0 ? ["Anterior", "Próximo"] : ["Previous", "Next"];
    var make = function (dir, text) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "row__nav row__nav--" + dir;
      button.setAttribute("aria-label", text);
      button.innerHTML =
        '<svg class="icon" aria-hidden="true"><use href="/assets/icons.svg#chevron-' + (dir === "prev" ? "left" : "right") + '"></use></svg>';
      button.addEventListener("click", function () {
        track.scrollBy({ left: (dir === "prev" ? -1 : 1) * track.clientWidth * 0.85, behavior: "smooth" });
      });
      viewport.appendChild(button);
      return button;
    };
    var prev = make("prev", label[0]);
    var next = make("next", label[1]);
    var update = function () {
      var max = track.scrollWidth - track.clientWidth - 2;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft >= max;
      prev.hidden = next.hidden = max <= 0;
    };
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  });

  // Cards: a soft light that follows the pointer.
  if (window.matchMedia("(hover: hover)").matches) {
    document.addEventListener(
      "pointermove",
      function (event) {
        var card = event.target.closest && event.target.closest(".card--link");
        if (!card) return;
        var box = card.getBoundingClientRect();
        card.style.setProperty("--mx", event.clientX - box.left + "px");
        card.style.setProperty("--my", event.clientY - box.top + "px");
      },
      { passive: true }
    );
  }

  // Share: copy the canonical URL.
  var copy = document.querySelector("[data-copy-link]");
  if (copy && navigator.clipboard) {
    var copyLabel = copy.querySelector("span");
    var original = copyLabel.textContent;
    copy.hidden = false;
    copy.addEventListener("click", function () {
      navigator.clipboard.writeText(copy.dataset.copyLink).then(function () {
        copyLabel.textContent = copy.dataset.copied;
        setTimeout(function () {
          copyLabel.textContent = original;
        }, 2000);
      });
    });
  }

  // Table of contents: mark the section being read.
  var tocLinks = document.querySelectorAll(".toc a[href^='#']");
  if (tocLinks.length && "IntersectionObserver" in window) {
    var byId = {};
    tocLinks.forEach(function (a) {
      byId[a.getAttribute("href").slice(1)] = a;
    });
    var current;
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          if (current) current.removeAttribute("aria-current");
          current = byId[entry.target.id];
          if (current) current.setAttribute("aria-current", "true");
        });
      },
      { rootMargin: "0px 0px -70% 0px" }
    );
    Object.keys(byId).forEach(function (id) {
      var heading = document.getElementById(id);
      if (heading) observer.observe(heading);
    });
  }
})();
