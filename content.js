(function () {
  // Prevent injecting twice
  if (document.getElementById("yashu-filter-bar")) return;

  // Create the floating bar
  const bar = document.createElement("div");
  bar.id = "yashu-filter-bar";
  bar.innerHTML = `
    <div class="yf-header">
      <span>Custom LinkedIn Filter</span>
      <button class="yf-toggle" id="yf-min-btn" title="Minimize">−</button>
    </div>
    <div id="yf-body">
      <input type="text" id="yf-name" placeholder="Name (optional)" />
      <input type="text" id="yf-uni" placeholder="University (e.g. Alliance University)" />
      <input type="text" id="yf-batch" placeholder="Batch (e.g. 2025-2029)" />
      <input type="text" id="yf-course" placeholder="Course (e.g. B.Tech, AIML)" />
      <input type="text" id="yf-role" placeholder="Role (e.g. Founder, Co-founder)" />
      <div class="yf-actions">
        <button class="yf-btn yf-btn-search" id="yf-search-btn">Search</button>
        <button class="yf-btn yf-btn-filter" id="yf-filter-btn">Filter Page</button>
        <button class="yf-btn yf-btn-reset" id="yf-reset-btn">Reset</button>
      </div>
      <div class="yf-status" id="yf-status">Ready on LinkedIn</div>
    </div>
  `;
  document.body.appendChild(bar);

  const statusEl = document.getElementById("yf-status");
  const bodyEl = document.getElementById("yf-body");
  const minBtn = document.getElementById("yf-min-btn");

  // Save/load inputs so they stay filled after page reload
  const fields = ["yf-name", "yf-uni", "yf-batch", "yf-course", "yf-role"];
  chrome.storage.local.get(fields, (saved) => {
    fields.forEach((id) => {
      if (saved[id]) document.getElementById(id).value = saved[id];
    });
  });

  fields.forEach((id) => {
    document.getElementById(id).addEventListener("input", (e) => {
      chrome.storage.local.set({ [id]: e.target.value });
    });
  });

  // Minimize toggle
  minBtn.addEventListener("click", () => {
    const isHidden = bodyEl.style.display === "none";
    bodyEl.style.display = isHidden ? "block" : "none";
    minBtn.textContent = isHidden ? "−" : "+";
  });

  // 1. SEARCH: Redirects LinkedIn to the compiled People search
  document.getElementById("yf-search-btn").addEventListener("click", () => {
    const name = document.getElementById("yf-name").value.trim();
    const uni = document.getElementById("yf-uni").value.trim();
    const batch = document.getElementById("yf-batch").value.trim();
    const course = document.getElementById("yf-course").value.trim();
    const role = document.getElementById("yf-role").value.trim();

    const parts = [];
    if (name) parts.push(`"${name}"`);
    if (uni) parts.push(`"${uni}"`);
    if (batch) parts.push(`"${batch}"`);
    if (course) parts.push(`"${course}"`);
    if (role) {
      // Allow comma-separated roles like: Founder, Co-founder
      const roleGroup = role
        .split(",")
        .map((r) => `"${r.trim()}"`)
        .filter(Boolean)
        .join(" OR ");
      parts.push(`(${roleGroup})`);
    }

    const query = parts.join(" AND ");
    if (!query) {
      statusEl.textContent = "Enter at least one filter first!";
      return;
    }

    const url = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}`;
    window.location.href = url;
  });

  // 2. FILTER PAGE: Strictly hides visible cards that don't match
  document.getElementById("yf-filter-btn").addEventListener("click", () => {
    const uni = document.getElementById("yf-uni").value.trim().toLowerCase();
    const batch = document.getElementById("yf-batch").value.trim().toLowerCase();
    const course = document.getElementById("yf-course").value.trim().toLowerCase();
    const role = document.getElementById("yf-role").value.trim().toLowerCase();

    // Find LinkedIn search result list items
    const cards = document.querySelectorAll("li.reusable-search__result-container, div[data-view-name='search-entity-result-universal-template']");
    if (cards.length === 0) {
      statusEl.textContent = "No result cards found on this page.";
      return;
    }

    let shown = 0;
    cards.forEach((card) => {
      const text = card.innerText.toLowerCase();
      let matches = true;

      if (uni && !text.includes(uni)) matches = false;
      if (batch && !text.includes(batch)) matches = false;
      if (course && !text.includes(course)) matches = false;
      if (role) {
        const roles = role.split(",").map((r) => r.trim()).filter(Boolean);
        if (!roles.some((r) => text.includes(r))) matches = false;
      }

      if (matches) {
        card.classList.remove("yf-hidden");
        shown++;
      } else {
        card.classList.add("yf-hidden");
      }
    });

    statusEl.textContent = `Showing ${shown} of ${cards.length} matching cards.`;
  });

  // 3. RESET: Un-hides everything
  document.getElementById("yf-reset-btn").addEventListener("click", () => {
    document.querySelectorAll(".yf-hidden").forEach((el) => el.classList.remove("yf-hidden"));
    statusEl.textContent = "All cards restored.";
  });
})();