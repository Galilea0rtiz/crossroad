document.addEventListener("DOMContentLoaded", async () => {
  initializeAboutModal();
  initializeSubmitForm();
  initializeSidePanel();
  initializeSearch();

  await loadStoriesFromServer();

  try {
    initializeGraph();
  } catch (error) {
    console.error("Graph failed to load:", error);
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
  try {
    const response = await fetch("/api/stories");

    if (!response.ok) return;

    const rows = await response.json();

    rows.forEach((row) => {
      const node = storyRowToNode(row);

      nodes.push(node);

      edges.push({
        source: row.category.toLowerCase(),
        target: node.id,
        strength: 0.7
      });
    });
  } catch (error) {
    console.error("Could not load saved stories:", error);
  }
}

function initializeSearch() {
  const searchInput = document.getElementById("searchInput");

  if (!searchInput) return;

  searchInput.addEventListener("input", (event) => {
    const searchTerm = event.target.value.toLowerCase().trim();

    if (searchTerm === "") {
      if (typeof resetGraphHighlight === "function") {
        resetGraphHighlight();
      }
      return;
    }

    const matchedNode = nodes.find((node) =>
      node.title.toLowerCase().includes(searchTerm) ||
      node.category.toLowerCase().includes(searchTerm)
    );

    if (matchedNode) {
      openPanel(matchedNode);

      if (typeof focusNode === "function") {
        focusNode(matchedNode.id);
      }
    }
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
    }, 500);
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
