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

  // Theme: flip between light and dark and remember the choice (the initial theme is set in <head>).
  var themeToggle = document.querySelector("[data-theme-toggle]");
  if (themeToggle) {
    themeToggle.hidden = false;
    themeToggle.addEventListener("click", function () {
      var next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      var apply = function () {
        document.documentElement.dataset.theme = next;
      };
      try {
        localStorage.setItem("theme", next);
      } catch (e) {}
      if (document.startViewTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(apply);
      else apply();
    });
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

  // Consent: analytics load only after an explicit "Accept" (see the loader in <head>).
  var consent = document.querySelector("[data-consent]");
  if (consent) {
    var stored = null;
    try {
      stored = localStorage.getItem("consent");
    } catch (e) {}
    if (!stored) consent.hidden = false;
    consent.addEventListener("click", function (event) {
      var button = event.target.closest("[data-consent-choice]");
      if (!button) return;
      var choice = button.dataset.consentChoice;
      try {
        localStorage.setItem("consent", choice);
      } catch (e) {}
      consent.hidden = true;
      if (choice === "granted" && window.loadAnalytics) window.loadAnalytics();
      if (choice === "denied" && window.analyticsLoaded) {
        // Withdrawn after accepting: tell both tools, then reload without them.
        window.gtag("consent", "update", { analytics_storage: "denied" });
        if (window.clarity) window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "denied" });
        location.reload();
      }
    });
    document.querySelectorAll("[data-consent-open]").forEach(function (open) {
      open.hidden = false;
      open.addEventListener("click", function () {
        consent.hidden = false;
        consent.querySelector("[data-consent-choice]").focus();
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
