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

  // 1. SEARCH: Uses strict AND when multiple fields are filled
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
    if (course) {
      // Single course -> exact phrase; comma-separated -> grouped OR
      const courses = course.split(",").map((c) => `"${c.trim()}"`).filter(Boolean);
      parts.push(courses.length > 1 ? `(${courses.join(" OR ")})` : courses[0]);
    }
    if (role) {
      const roles = role.split(",").map((r) => `"${r.trim()}"`).filter(Boolean);
      parts.push(roles.length > 1 ? `(${roles.join(" OR ")})` : roles[0]);
    }

    if (parts.length === 0) {
      statusEl.textContent = "Enter at least one filter first!";
      return;
    }

    // If only 1 filter is filled, don't wrap in extra AND
    const query = parts.length === 1 ? parts[0] : parts.join(" AND ");
    const url = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}`;
    window.location.href = url;
  });

  // 2. FILTER PAGE: Strictly hides any card missing even ONE filled filter
  document.getElementById("yf-filter-btn").addEventListener("click", () => {
    const name = document.getElementById("yf-name").value.trim().toLowerCase();
    const uni = document.getElementById("yf-uni").value.trim().toLowerCase();
    const batch = document.getElementById("yf-batch").value.trim().toLowerCase();
    const course = document.getElementById("yf-course").value.trim().toLowerCase();
    const role = document.getElementById("yf-role").value.trim().toLowerCase();

    const cards = document.querySelectorAll(
      "li.reusable-search__result-container, div[data-view-name='search-entity-result-universal-template']"
    );
    if (cards.length === 0) {
      statusEl.textContent = "No result cards found on this page.";
      return;
    }

    let shown = 0;
    cards.forEach((card) => {
      const text = card.innerText.toLowerCase();
      let matchesAll = true; // Strict AND flag

      if (name && !text.includes(name)) matchesAll = false;
      if (uni && !text.includes(uni)) matchesAll = false;
      if (batch && !text.includes(batch)) matchesAll = false;
      if (course) {
        const courses = course.split(",").map((c) => c.trim()).filter(Boolean);
        if (!courses.some((c) => text.includes(c))) matchesAll = false;
      }
      if (role) {
        const roles = role.split(",").map((r) => r.trim()).filter(Boolean);
        if (!roles.some((r) => text.includes(r))) matchesAll = false;
      }

      if (matchesAll) {
        card.classList.remove("yf-hidden");
        shown++;
      } else {
        card.classList.add("yf-hidden");
      }
    });

    statusEl.textContent = `Strict AND: ${shown} of ${cards.length} matched all filters.`;
  });

  // 3. RESET: Un-hides all cards, clears every input box, and wipes saved storage
  document.getElementById("yf-reset-btn").addEventListener("click", () => {
    // 1. Restore any hidden profile cards
    document.querySelectorAll(".yf-hidden").forEach((el) => el.classList.remove("yf-hidden"));

    // 2. Clear all 5 input boxes on screen
    fields.forEach((id) => {
      document.getElementById(id).value = "";
    });

    // 3. Delete the saved entries so they don't reappear on reload
    chrome.storage.local.remove(fields, () => {
      statusEl.textContent = "Cleared all filters and restored cards.";
    });
  });
