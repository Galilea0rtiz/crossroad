document.addEventListener("DOMContentLoaded", async () => {
  initializeAboutModal();
  initializeSubmitForm();
  initializeSidePanel();
  initializeSearch();
  openShareFromLink();

  // Draw the map right away, then add saved stories when the server answers
  try {
    initializeGraph();
  } catch (error) {
    console.error("Graph failed to load:", error);
  }

  const added = await loadStoriesFromServer();

  if (added > 0 && typeof updateGraph === "function") {
    updateGraph();
  }
});

function storyRowToNode(row) {
  return {
    id: "story-" + row.id,
    title: row.title,
    category: row.category,
    stories: 1,
    avgAge: row.age,
    happinessAfter: row.happiness,
    description: row.description
  };
}

async function loadStoriesFromServer() {
  // Give up after 6 seconds so a slow server never holds the page hostage
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  let added = 0;

  try {
    const response = await fetch("/api/stories", { signal: controller.signal });

    if (!response.ok) return 0;

    const rows = await response.json();
    const existing = new Set(nodes.map((n) => n.id));

    rows.forEach((row) => {
      if (!row || !row.category) return;

      const node = storyRowToNode(row);
      if (existing.has(node.id)) return;

      nodes.push(node);
      existing.add(node.id);
      added++;

      edges.push({
        source: row.category.toLowerCase(),
        target: node.id,
        strength: 0.7
      });
    });
  } catch (error) {
    console.error("Could not load saved stories:", error);
  } finally {
    clearTimeout(timer);
  }

  return added;
}

function initializeSearch() {
  const searchInput = document.getElementById("searchInput");

  if (!searchInput) return;

  let searchTimer;
  let lastMatchId = null;

  // Wait until typing pauses, and only move the camera when the match changes
  searchInput.addEventListener("input", (event) => {
    clearTimeout(searchTimer);

    searchTimer = setTimeout(() => {
      const searchTerm = event.target.value.toLowerCase().trim();

      if (searchTerm === "") {
        lastMatchId = null;
        if (typeof resetGraphHighlight === "function") {
          resetGraphHighlight();
        }
        return;
      }

      const matchedNode = nodes.find((node) =>
        node.title.toLowerCase().includes(searchTerm) ||
        node.category.toLowerCase().includes(searchTerm)
      );

      if (matchedNode && matchedNode.id !== lastMatchId) {
        lastMatchId = matchedNode.id;
        openPanel(matchedNode);

        if (typeof focusNode === "function") {
          focusNode(matchedNode.id);
        }
      }
    }, 180);
  });
}

function initializeAboutModal() {
  const aboutBtn = document.getElementById("aboutBtn");
  const aboutModal = document.getElementById("aboutModal");
  const closeAbout = document.getElementById("closeAbout");

  if (!aboutBtn || !aboutModal || !closeAbout) return;

  aboutBtn.addEventListener("click", () => {
    aboutModal.classList.remove("hidden");
  });

  closeAbout.addEventListener("click", () => {
    aboutModal.classList.add("hidden");
  });

  aboutModal.addEventListener("click", (event) => {
    if (event.target === aboutModal) {
      aboutModal.classList.add("hidden");
    }
  });
}

function initializeSubmitForm() {
  const submitBtn = document.getElementById("submitBtn");
  const submitModal = document.getElementById("submitModal");
  const closeSubmit = document.getElementById("closeSubmit");
  const submitForm = document.getElementById("submitForm");

  if (!submitBtn || !submitModal || !closeSubmit || !submitForm) return;

  submitBtn.addEventListener("click", () => {
    const sidePanel = document.getElementById("sidePanel");
    if (sidePanel) sidePanel.classList.remove("open");
    submitModal.classList.remove("hidden");
  });

  closeSubmit.addEventListener("click", () => {
    submitModal.classList.add("hidden");
  });

  submitModal.addEventListener("click", (event) => {
    if (event.target === submitModal) {
      submitModal.classList.add("hidden");
    }
  });

  submitForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = document.getElementById("storyTitle").value.trim();
    const category = document.getElementById("storyCategory").value;
    const age = Number(document.getElementById("storyAge").value);
    const happiness = Number(document.getElementById("storyHappiness").value);
    const description = document.getElementById("storyDescription").value.trim();

    if (!title || !category || !age || !happiness || !description) {
      alert("Please fill out every field.");
      return;
    }

    const submitButton = submitForm.querySelector("button[type='submit']");
    if (submitButton) submitButton.disabled = true;

    let newNode;

    try {
      const response = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, category, age, happiness, description })
      });

      if (!response.ok) throw new Error("Save failed with status " + response.status);

      const savedRow = await response.json();
      newNode = storyRowToNode(savedRow);
    } catch (error) {
      console.error("Could not save story, keeping it local only:", error);

      newNode = {
        id: "local-" + Date.now(),
        title: title,
        category: category,
        stories: 1,
        avgAge: age,
        happinessAfter: happiness,
        description: description
      };
    }

    if (submitButton) submitButton.disabled = false;

    nodes.push(newNode);

    edges.push({
      source: category.toLowerCase(),
      target: newNode.id,
      strength: 0.7
    });

    submitModal.classList.add("hidden");
    submitForm.reset();

    if (typeof redrawGraph === "function") {
      redrawGraph();
    }

    setTimeout(() => {
      openPanel(newNode);

      if (typeof focusNode === "function") {
        focusNode(newNode.id);
      }
    }, 300);
  });
}

function initializeSidePanel() {
  const closePanel = document.getElementById("closePanel");
  const sidePanel = document.getElementById("sidePanel");

  if (!closePanel || !sidePanel) return;

  closePanel.addEventListener("click", () => {
    sidePanel.classList.remove("open");
  });
}

function openPanel(node) {
  const sidePanel = document.getElementById("sidePanel");
  const relatedList = document.getElementById("relatedList");

  if (!sidePanel || !node) return;

  sidePanel.classList.add("open");

  document.getElementById("panelCategory").textContent = node.category || "";
  document.getElementById("panelTitle").textContent = node.title || "";
  document.getElementById("panelStories").textContent = node.stories || 0;
  document.getElementById("panelAge").textContent = node.avgAge || 0;
  document.getElementById("panelHappiness").textContent = (node.happinessAfter || 0) + "/10";
  document.getElementById("panelDescription").textContent = node.description || "";

  if (relatedList) {
    relatedList.innerHTML = "";
  }
}

// Links ending in #share (e.g. from the portfolio) open the share form directly
function openShareFromLink() {
  const open = () => {
    if (location.hash !== "#share") return;
    const submitModal = document.getElementById("submitModal");
    if (submitModal) submitModal.classList.remove("hidden");
  };

  open();
  window.addEventListener("hashchange", open);
}
