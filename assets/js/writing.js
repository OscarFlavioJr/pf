// Search and filtering for the writing index. Without JavaScript every article stays listed.
(function () {
  var finder = document.querySelector("[data-finder]");
  var list = document.querySelector("[data-post-list]");
  if (!finder || !list) return;

  var input = finder.querySelector("input[type=search]");
  var chips = finder.querySelectorAll("[data-category]");
  var status = finder.querySelector("[data-status]");
  var featured = document.querySelector("[data-featured]");
  var empty = document.querySelector("[data-empty]");
  var rows = Array.prototype.slice.call(list.querySelectorAll("[data-post]"));
  var text = finder.dataset;
  var state = { q: "", category: "", tag: "" };

  function normalize(value) {
    return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  }

  rows.forEach(function (row) {
    row._haystack = normalize(row.textContent);
  });

  function readUrl() {
    var params = new URLSearchParams(location.search);
    state.q = params.get("q") || "";
    state.category = params.get("category") || "";
    state.tag = params.get("tag") || "";
    input.value = state.q;
  }

  function writeUrl() {
    var params = new URLSearchParams();
    if (state.q) params.set("q", state.q);
    if (state.category) params.set("category", state.category);
    if (state.tag) params.set("tag", state.tag);
    var query = params.toString();
    history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + location.hash);
  }

  function render() {
    var q = normalize(state.q);
    var shown = 0;
    rows.forEach(function (row) {
      var tags = row.dataset.tags.split("|");
      var match =
        (!state.category || row.dataset.category === state.category) &&
        (!state.tag || tags.indexOf(state.tag) !== -1) &&
        (!q || row._haystack.indexOf(q) !== -1);
      row.hidden = !match;
      if (match) shown++;
    });

    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", String(chip.dataset.category === state.category));
    });

    var filtering = Boolean(state.q || state.category || state.tag);
    if (featured) featured.hidden = filtering;
    empty.hidden = shown !== 0;

    var parts = [shown === 1 ? text.one : text.many.replace("{n}", shown)];
    if (state.tag) parts.push(text.tagged.replace("{tag}", state.tag));
    status.querySelector("[data-count]").textContent = parts.join(" · ");
    status.querySelector("[data-clear]").hidden = !filtering;
  }

  input.addEventListener("input", function () {
    state.q = input.value;
    writeUrl();
    render();
  });

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var value = chip.dataset.category;
      state.category = state.category === value ? "" : value;
      writeUrl();
      render();
    });
  });

  list.addEventListener("click", function (event) {
    var tag = event.target.closest("[data-tag]");
    if (!tag) return;
    state.tag = state.tag === tag.dataset.tag ? "" : tag.dataset.tag;
    writeUrl();
    render();
    finder.scrollIntoView({ block: "start" });
  });

  status.querySelector("[data-clear]").addEventListener("click", function () {
    state = { q: "", category: "", tag: "" };
    input.value = "";
    writeUrl();
    render();
    input.focus();
  });

  finder.hidden = false;
  readUrl();
  render();
})();
