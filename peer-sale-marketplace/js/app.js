/* ==========================================
   HOSTEL STUFF - CENTRAL LOGIC ENGINE
   ========================================== */
console.log("WELCOME TO THIS AMAZING PLATFORM FOR STUDENTS");
const ADMIN_EMAIL = "nirmalkasera2001@gmail.com";
const STORAGE_KEY = 'hostel_stuff_listings';
const FAVORITES_KEY = 'hostel_stuff_favorites';
const SUGGESTIONS_KEY = 'hostel_stuff_suggestions';
let deferredPrompt;
window.addEventListener("beforeinstallprompt", (e) => {

  e.preventDefault();

  deferredPrompt = e;

  document
    .getElementById("install-banner")
    .classList.remove("hidden");

});
document.getElementById("btn-install-banner").addEventListener("click", async () => {

  if (!deferredPrompt) return;

  deferredPrompt.prompt();

  const { outcome } = await deferredPrompt.userChoice;

  if (outcome === "accepted") {

    document
      .getElementById("install-banner")
      .classList.add("hidden");

  }

  deferredPrompt = null;

});
// Firebase Authentication
let auth = null;
let currentUser = null;
function checkFirebaseConfigured() {
  return firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    firebaseConfig.databaseURL &&
    firebaseConfig.databaseURL !== "https://YOUR_PROJECT-default-rtdb.firebaseio.com";
}

try {
  if (checkFirebaseConfigured()) {
    auth = firebase.auth()
    isFirebaseActive = true;
    console.log("Firebase Realtime Database initialized successfully!");
  } else {
    console.warn("Firebase not configured. Running in LocalStorage fallback mode.");
  }
} catch (err) {
  console.error("Error initializing Firebase: ", err);
  console.warn("Falling back to LocalStorage mode.");
}

// Default mock suggestions
const DEFAULT_SUGGESTIONS = [
  {
    id: "sug-1",
    title: "Add a Dark/Light Mode toggle",
    type: "design",
    description: "The dark mode is beautiful, but some users might prefer a lighter theme during the day. A simple toggle in the navbar would be awesome!",
    author: "Sarah, Room 305",
    createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
  },
  {
    id: "sug-2",
    title: "Search autocomplete and history",
    type: "feature",
    description: "It would be nice if the search bar suggested common items or colleges as you type and saved our recent searches.",
    author: "Anonymous",
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString()
  }
];

// Default Seed Listings (Empty by default)
const DEFAULT_LISTINGS = [];

// Central App State
let state = {
  listings: [],
  favorites: [],
  suggestions: [],
  currentTab: "browse", // "browse" | "how" | "my-listings" | "favorites" | "suggestions"
  selectedCategory: "all",
  searchQuery: "",
  collegeQuery: "",
  sortBy: "newest",
  activeProductId: null,
  pinAction: null, // "delete" | "sold"
  uploadedBase64: null, // Store image base64 during upload
  recoveryCode: null // Store generated recovery code
};

// ==========================================
// Initialization
// ==========================================
function init() {
  const banner = document.getElementById("install-banner");

  if (!localStorage.getItem("hideInstallBanner")) {

    banner.classList.remove("hidden");

  }
  // Configure session persistence
  if (isFirebaseActive) {
    auth.setPersistence(firebase.auth.Auth.Persistence.SESSION)
      .then(() => {
        console.log("Session persistence enabled.");
      })
      .catch((error) => {
        console.error("Persistence error:", error);
      });
  }
  // Load favorites (favorites are stored locally per device)
  const storedFavs = localStorage.getItem(FAVORITES_KEY);
  if (storedFavs) {
    state.favorites = JSON.parse(storedFavs);
  }

  if (isFirebaseActive) {
    // Load and listen to listings from Firebase Realtime Database
    db.ref('listings').on('value', (snapshot) => {
      const data = snapshot.val();
      if (data) {
        state.listings = Object.values(data);
        // Filter out any default listings just in case
        state.listings = state.listings.filter(item => !item.id.startsWith("default-"));
      } else {
        state.listings = [];
      }
      checkAutoExpiries();
      render();
    }, (error) => {
      console.error("Firebase listings load error:", error);
    });

    // Load and listen to suggestions from Firebase Realtime Database
    db.ref('suggestions').on('value', (snapshot) => {
      const data = snapshot.val();
      if (data) {
        state.suggestions = Object.values(data).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      } else {
        state.suggestions = [];
      }
      if (state.currentTab === "suggestions") {
        render();
      }
    }, (error) => {
      console.error("Firebase suggestions load error:", error);
    });
  } else {
    // FALLBACK: Load listings from LocalStorage
    const storedListings = localStorage.getItem(STORAGE_KEY);
    if (storedListings) {
      state.listings = JSON.parse(storedListings).filter(item => !item.id.startsWith("default-"));
      saveListingsToStorage();
    } else {
      state.listings = [...DEFAULT_LISTINGS];
      saveListingsToStorage();
    }

    // FALLBACK: Load suggestions from LocalStorage
    const storedSuggestions = localStorage.getItem(SUGGESTIONS_KEY);
    if (storedSuggestions) {
      state.suggestions = JSON.parse(storedSuggestions);
    } else {
      state.suggestions = [...DEFAULT_SUGGESTIONS];
      saveSuggestionsToStorage();
    }
  }

  // Check auto-expiry limits (for local mode setup)
  if (!isFirebaseActive) {
    checkAutoExpiries();
  }

  // Setup Event Listeners
  setupEventListeners();

  // Initial Render
  render();
}

function saveListingsToStorage() {
  if (isFirebaseActive) {
    const listingsMap = {};
    state.listings.forEach(item => {
      listingsMap[item.id] = item;
    });
    db.ref('listings').set(listingsMap).catch(err => console.error("Firebase save listings failed:", err));
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.listings));
  }
}

function saveFavoritesToStorage() {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites));
}

function saveSuggestionsToStorage() {
  if (isFirebaseActive) {
    const suggestionsMap = {};
    state.suggestions.forEach(item => {
      suggestionsMap[item.id] = item;
    });
    db.ref('suggestions').set(suggestionsMap).catch(err => console.error("Firebase save suggestions failed:", err));
  } else {
    localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(state.suggestions));
  }
}

function checkAutoExpiries() {

  const now = Date.now();

  if (!currentUser) {
    console.log("Auto-expiry skipped: user is not authenticated.");
    return;
  }

  const isAdmin =
    currentUser.email === "nirmalkasera2001@gmail.com";

  state.listings
    .filter(item =>
      item.expiresAt &&
      item.expiresAt <= now
    )
    .forEach(item => {

      const isOwner =
        item.ownerUID === currentUser.uid;

      if (!isAdmin && !isOwner) {
        return;
      }

      db.ref("listings/" + item.id)
        .remove()
        .then(() => {

          console.log(
            "Expired listing removed:",
            item.title
          );

          return db.ref("reports/" + item.id).remove();

        })
        .catch(error => {

          console.error(
            "Failed to remove expired listing:",
            item.id,
            error
          );

        });

    });
}

// ==========================================
// Rendering Engine
// ==========================================
function render() {
  const grid = document.getElementById("products-grid");
  const emptyState = document.getElementById("empty-state");
  const suggestionsLog = document.getElementById("suggestions-log");
  const howPanel = document.getElementById("how-it-works-panel");
  const adminPanel = document.getElementById("admin-dashboard");
  const heroSection = document.querySelector(".hero-section");
  const filterControls = document.querySelector(".filter-controls");

  grid.innerHTML = "";
  if (howPanel) howPanel.classList.add("hidden");
  if (adminPanel) adminPanel.classList.add("hidden");
  if (state.currentTab === "admin") {

    grid.classList.add("hidden");
    emptyState.classList.add("hidden");

    if (suggestionsLog) suggestionsLog.classList.add("hidden");
    if (howPanel) howPanel.classList.add("hidden");

    if (filterControls) filterControls.classList.add("hidden");
    if (heroSection) heroSection.classList.add("hidden");

    if (adminPanel) {
      adminPanel.classList.remove("hidden");
      renderAdminDashboard();
    }

  }
  else if (state.currentTab === "how") {
    grid.classList.add("hidden");
    emptyState.classList.add("hidden");
    if (suggestionsLog) suggestionsLog.classList.add("hidden");
    if (filterControls) filterControls.classList.add("hidden");
    if (heroSection) heroSection.classList.add("hidden");
    if (howPanel) howPanel.classList.remove("hidden");
  } else if (state.currentTab === "suggestions") {
    grid.classList.add("hidden");
    emptyState.classList.add("hidden");

    if (filterControls) filterControls.classList.add("hidden");
    if (heroSection) heroSection.classList.add("hidden");

    if (suggestionsLog) {
      suggestionsLog.classList.remove("hidden");
      renderSuggestions();
    }
  } else {
    if (suggestionsLog) suggestionsLog.classList.add("hidden");

    // Only show the hero section on the "browse" tab
    if (heroSection) {
      if (state.currentTab === "browse") {
        heroSection.classList.remove("hidden");
      } else {
        heroSection.classList.add("hidden");
      }
    }

    // Show filter controls for catalog tabs
    if (filterControls) {
      if (state.currentTab === "suggestions" || state.currentTab === "how") {
        filterControls.classList.add("hidden");
      } else {
        filterControls.classList.remove("hidden");
      }
    }

    // Apply filters
    let filtered = getFilteredListings();

    // Apply sorting
    filtered = sortListings(filtered);

    // Render Grid
    if (filtered.length === 0) {
      grid.classList.add("hidden");
      emptyState.classList.remove("hidden");
    } else {
      grid.classList.remove("hidden");
      emptyState.classList.add("hidden");

      filtered.forEach(item => {
        const card = createProductCard(item);
        grid.appendChild(card);
      });
    }
  }

  // Update tabs/filters active classes
  updateActiveUI();
}





function getFilteredListings() {
  const now = Date.now();
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;

  return state.listings.filter(item => {
    // 1. Tab filter
    if (state.currentTab === "browse") {
      const isExpired = (now - new Date(item.createdAt).getTime()) >= fourteenDaysMs;
      if (item.status !== "active" || isExpired) return false;
    } else if (state.currentTab === "my-listings") {
      if (!item.isUserAdded) return false;
    } else if (state.currentTab === "favorites") {
      if (!state.favorites.includes(item.id)) return false;
    }

    // 2. Category filter
    if (state.selectedCategory !== "all" && item.category !== state.selectedCategory) {
      return false;
    }

    // 3. Search query filter
    if (state.searchQuery.trim() !== "") {
      const q = state.searchQuery.toLowerCase();
      const titleMatch = item.title.toLowerCase().includes(q);
      const descMatch = item.description.toLowerCase().includes(q);
      if (!titleMatch && !descMatch) return false;
    }

    // 4. College query filter
    if (state.collegeQuery.trim() !== "") {
      const cq = state.collegeQuery.toLowerCase();
      if (!item.collegeName || !item.collegeName.toLowerCase().includes(cq)) {
        return false;
      }
    }

    return true;
  });
}

function sortListings(list) {
  return [...list].sort((a, b) => {
    if (state.sortBy === "newest") {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    } else if (state.sortBy === "price-low") {
      return a.price - b.price;
    } else if (state.sortBy === "price-high") {
      return b.price - a.price;
    }
    return 0;
  });
}

function createProductCard(item) {
  const isFav = state.favorites.includes(item.id);
  const card = document.createElement("div");
  card.className = "product-card";
  card.dataset.id = item.id;

  const priceStr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(item.price);
  const relativeDate = formatRelativeDate(item.createdAt);

  // Badge Status logic
  // Badge Status logic
  let badgeHTML = "";

  const created = Number(item.createdAt) || Date.now();

  const isNew =
    (Date.now() - created) < (48 * 60 * 60 * 1000);

  const isPopular =
    (item.views || 0) >= 100;

  if (item.status === "sold") {

    badgeHTML = `<span class="badge badge-sold">
      <i class="fa-solid fa-circle-check"></i> Sold
  </span>`;

  } else if (item.status === "flagged") {

    badgeHTML = `<span class="badge badge-flagged">
      <i class="fa-solid fa-triangle-exclamation"></i> Flagged
  </span>`;

  } else if (item.status === "expired") {

    badgeHTML = `<span class="badge badge-expired">
      <i class="fa-solid fa-clock"></i> Expired
  </span>`;

  } else {

    badgeHTML = `
      <span class="badge badge-condition">${item.condition}</span>

      ${isNew
        ? `<span class="badge badge-new">🟢 NEW</span>`
        : ""}

      ${isPopular
        ? `<span class="badge badge-popular">🔥 Popular</span>`
        : ""}
  `;

  }

  card.innerHTML = `
    <div class="product-image-wrapper">
      <div class="card-badges">
        ${badgeHTML}
      </div>
      <button class="btn-favorite-card ${isFav ? 'active' : ''}" data-id="${item.id}" title="${isFav ? 'Remove' : 'Save'}">
        <i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>
      </button>
      <img src="${item.image}" alt="${item.title}" onerror="this.src='https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=400&auto=format&fit=crop'">
    </div>
    <div class="product-info">
      <div class="product-meta-top">
        <span class="product-category">${item.category}</span>
        <span class="product-date">${relativeDate}</span>
      </div>
      <h3 class="product-title">${item.title}</h3>
      <div class="product-college">
        <i class="fa-solid fa-graduation-cap"></i> ${item.collegeName || 'Unknown College'}
      </div>
      <p class="product-desc-snippet">${item.description}</p>
      <div class="product-meta-bottom">

        <div>
          <span class="product-price">${priceStr}</span><br>

          <small class="product-views">
            👁 ${item.views || 0} Views
          </small>
        </div>

        <button class="btn btn-secondary btn-sm btn-view-details" data-id="${item.id}">
        View Details
        </button>

      </div>
    </div>
  `;

  card.addEventListener("click", (e) => {
    if (e.target.closest(".btn-favorite-card")) {
      e.stopPropagation();
      toggleFavorite(item.id);
      return;
    }
    openDetailsModal(item.id);
  });

  return card;
}

function updateActiveUI() {
  const title = document.getElementById("section-title");
  if (state.currentTab === "browse") {
    title.innerText = "Explore Catalog";
  } else if (state.currentTab === "how") {
    title.innerText = "How It Works";
  } else if (state.currentTab === "my-listings") {
    title.innerText = "My Listings";
  } else if (state.currentTab === "favorites") {
    title.innerText = "My Saved Favorites";
  } else if (state.currentTab === "suggestions") {
    title.innerText = "Website Improvement Suggestions";
  }

  // Update navbar tab highlight
  document.querySelectorAll(".btn-tab").forEach(btn => btn.classList.remove("active"));
  if (state.currentTab === "browse") {
    document.getElementById("btn-browse-tab").classList.add("active");
  } else if (state.currentTab === "how") {
    document.getElementById("btn-how-tab").classList.add("active");
  } else if (state.currentTab === "my-listings") {
    document.getElementById("btn-my-listings-tab").classList.add("active");
  } else if (state.currentTab === "favorites") {
    document.getElementById("btn-favorites-tab").classList.add("active");
  } else if (state.currentTab === "suggestions") {
    document.getElementById("btn-suggestions-tab").classList.add("active");
  }

  // Category buttons highlight
  document.querySelectorAll(".category-btn").forEach(btn => {
    if (btn.dataset.category === state.selectedCategory) {
      btn.classList.add("active");
    } else {
      btn.classList.remove("active");
    }
  });
}
// ==========================================
// Google Authentication
// ==========================================
function signInWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();

  auth.signInWithPopup(provider)
    .then((result) => {
      currentUser = result.user;
      showToast(`Welcome ${currentUser.displayName}!`, "success");
    })
    .catch((error) => {
      console.error(error);
      showToast("Google Sign-In failed.", "danger");
    });
}
auth.onAuthStateChanged((user) => {

  const adminBtn = document.getElementById("btn-admin-tab");

  if (user) {

    currentUser = user;
    window.currentUser = user;

    console.log("Logged in as:", user.displayName);

    if (user.email === ADMIN_EMAIL) {
      adminBtn.classList.remove("hidden");
    } else {
      adminBtn.classList.add("hidden");
    }

  } else {

    currentUser = null;
    window.currentUser = null;

    adminBtn.classList.add("hidden");

    console.log("User signed out");
  }

});

window.auth = auth;
window.signInWithGoogle = signInWithGoogle;
// ==========================================
// Business Operations
// ==========================================
function toggleFavorite(id) {
  const index = state.favorites.indexOf(id);
  if (index === -1) {
    state.favorites.push(id);
    showToast("Added to favorites", "success");
  } else {
    state.favorites.splice(index, 1);
    showToast("Removed from favorites", "info");
  }
  saveFavoritesToStorage();
  render();

  if (state.activeProductId === id) {
    const detailFavBtn = document.getElementById("detail-btn-fav");
    if (detailFavBtn) {
      const isFav = state.favorites.includes(id);
      detailFavBtn.className = `btn-favorite-toggle ${isFav ? 'active' : ''}`;
      detailFavBtn.innerHTML = `<i class="${isFav ? 'fa-solid' : 'fa-regular'} fa-heart"></i>`;
    }
  }
}

function deleteListing(id) {

  const user = firebase.auth().currentUser;

  if (!user) {
    showToast("Please sign in first.", "warning");
    return;
  }

  const listing = state.listings.find(item => item.id === id);

  if (!listing) {
    showToast("Listing not found.", "danger");
    return;
  }

  if (listing.ownerUID !== user.uid) {
    showToast("Only the owner can delete this listing.", "danger");
    return;
  }

  if (!confirm("Are you sure you want to permanently delete this listing?")) {
    return;
  }

  db.ref("listings/" + id)
    .remove()
    .then(() => {
      closeModal("detail-modal");
      showToast("Listing deleted successfully.", "success");
    })
    .catch((err) => {
      console.error(err);
      showToast("Failed to delete listing.", "danger");
    });
}

function markListingAsSold(id) {

  const user = firebase.auth().currentUser;

  if (!user) {
    showToast("Please sign in first.", "warning");
    return;
  }

  const listing = state.listings.find(item => item.id === id);

  if (!listing) {
    showToast("Listing not found.", "danger");
    return;
  }

  if (listing.ownerUID !== user.uid) {
    showToast("Only the owner can mark this item as sold.", "danger");
    return;
  }

  db.ref("listings/" + id)
    .update({
      status: "sold"
    })
    .then(() => {
      closeModal("detail-modal");
      showToast("Item marked as sold.", "success");
    })
    .catch((err) => {
      console.error(err);
      showToast("Failed to update listing.", "danger");
    });
}



// ==========================================
// Modals View Managers
// ==========================================

function openModal(id) {
  document.getElementById(id).classList.remove("hidden");
}
function closeModal(id) {
  document.getElementById(id).classList.add("hidden");
  if (id === "detail-modal") state.activeProductId = null;
  if (id === "pin-prompt-modal") {
    // Reset PIN Prompt UI elements to standard
    document.getElementById("pin-prompt-text").innerText = "Please enter the 4-digit Owner PIN you created when listing this item.";
    document.getElementById("btn-forgot-pin").classList.remove("hidden");
    document.getElementById("pin-input").placeholder = "••••";
    state.recoveryCode = null;
  }
}

// ==========================================
// Owner PIN Verification Prompt
// ==========================================
function openPinPrompt(action) {
  const item = state.listings.find(x => x.id === state.activeProductId);

  if (!item) return;

  const user = firebase.auth().currentUser;

  if (!user) {
    showToast("Please sign in first.", "danger");
    return;
  }

  if (user.uid !== item.ownerUID) {
    showToast("Only the owner can modify this listing.", "danger");
    return;
  }

  if (action === "delete") {
    deleteListing(item.id);
  } else if (action === "sold") {
    markListingAsSold(item.id);
  }
}

function verifyPinAndExecute() {
  // PIN system removed
}


// ==========================================
// Event Listeners Configuration
// ==========================================
function setupEventListeners() {
  // Navigation Tabs
  document.getElementById("btn-close-install").addEventListener("click", () => {

    localStorage.setItem("hideInstallBanner", "true");

    document.getElementById("install-banner").classList.add("hidden");

  });
  document.getElementById("btn-browse-tab").addEventListener("click", () => {
    state.currentTab = "browse";
    render();
  });
  document.getElementById("btn-admin-tab").addEventListener("click", () => {
    state.currentTab = "admin";
    render();
  });
  document.getElementById("btn-how-tab").addEventListener("click", () => {
    state.currentTab = "how";
    render();
  });
  document.getElementById("btn-my-listings-tab").addEventListener("click", () => {
    state.currentTab = "my-listings";
    render();
  });
  document.getElementById("btn-favorites-tab").addEventListener("click", () => {
    state.currentTab = "favorites";
    render();
  });
  document.getElementById("btn-suggestions-tab").addEventListener("click", () => {
    state.currentTab = "suggestions";
    render();
  });

  // Website Suggestions / Improvement Modal events
  document.getElementById("btn-open-feedback").addEventListener("click", () => {
    document.getElementById("feedback-form").reset();
    openModal("feedback-modal");
  });
  document.getElementById("close-feedback-modal").addEventListener("click", () => closeModal("feedback-modal"));
  document.getElementById("btn-cancel-feedback").addEventListener("click", () => closeModal("feedback-modal"));
  document.getElementById("feedback-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const titleVal = document.getElementById("feedback-title").value.trim();
    const typeVal = document.getElementById("feedback-type").value;
    const descVal = document.getElementById("feedback-desc").value.trim();
    const authorVal = document.getElementById("feedback-author").value.trim();

    if (!titleVal || !typeVal || !descVal) {
      showToast("Please fill out all required fields", "danger");
      return;
    }

    const newSuggestion = {
      id: "sug-" + Date.now(),
      title: titleVal,
      type: typeVal,
      description: descVal,
      author: authorVal || "Anonymous",
      createdAt: new Date().toISOString()
    };

    state.suggestions.unshift(newSuggestion);
    saveSuggestionsToStorage();
    closeModal("feedback-modal");
    showToast("Feedback submitted! Thank you.", "success");

    if (state.currentTab === "suggestions") {
      render();
    }
  });

  // Search filter inputs
  document.getElementById("search-input").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    render();
  });
  document.getElementById("search-college").addEventListener("input", (e) => {
    state.collegeQuery = e.target.value;
    render();
  });

  // Category tags
  document.getElementById("category-bar").addEventListener("click", (e) => {
    const btn = e.target.closest(".category-btn");
    if (!btn) return;
    state.selectedCategory = btn.dataset.category;
    render();
  });

  // Sorting
  document.getElementById("sort-select").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    render();
  });

  // Reset Filters
  document.getElementById("btn-reset-filters").addEventListener("click", () => {
    state.searchQuery = "";
    state.collegeQuery = "";
    state.selectedCategory = "all";
    document.getElementById("search-input").value = "";
    document.getElementById("search-college").value = "";
    render();
  });

  // Brand logo reset
  document.getElementById("brand-logo").addEventListener("click", (e) => {
    e.preventDefault();
    state.currentTab = "browse";
    state.selectedCategory = "all";
    state.searchQuery = "";
    state.collegeQuery = "";
    document.getElementById("search-input").value = "";
    document.getElementById("search-college").value = "";
    render();
  });

  // Form Open Trigger
  document.getElementById("btn-list-item").addEventListener("click", async () => {

    if (!firebase.auth().currentUser) {

      try {
        await signInWithGoogle();
      } catch (error) {
        showToast("Google Sign-In cancelled.", "warning");
        return;
      }

    }

    document.getElementById("upload-form").reset();
    resetImageUploader();
    openModal("upload-modal");

  });

  document.getElementById("close-upload-modal").addEventListener("click", () => closeModal("upload-modal"));
  document.getElementById("btn-cancel-upload").addEventListener("click", () => closeModal("upload-modal"));

  // ==========================================
  // Image Upload Event Handlers
  // ==========================================
  const imageInput = document.getElementById("image-input");
  const dropzoneLabel = document.getElementById("dropzone-label");
  const previewContainer = document.getElementById("preview-container");
  const imagePreview = document.getElementById("image-preview");
  const btnRemovePreview = document.getElementById("btn-remove-preview");

  imageInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Check size limit: 1.5MB to stay safe in localStorage
    if (file.size > 1.5 * 1024 * 1024) {
      showToast("File size too large (Max 1.5MB). Please compress it.", "danger");
      imageInput.value = "";
      return;
    }

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", "hostelstuff");

    showToast("Uploading image...", "info");

    fetch("https://api.cloudinary.com/v1_1/vxtmuprx/image/upload", {
      method: "POST",
      body: formData
    })
      .then(res => res.json())
      .then(data => {

        state.uploadedBase64 = data.secure_url;

        imagePreview.src = data.secure_url;

        dropzoneLabel.classList.add("hidden");
        previewContainer.classList.remove("hidden");

        showToast("Image uploaded successfully!", "success");

      })
      .catch(err => {

        console.error(err);

        showToast("Image upload failed.", "danger");

      });
  });

  // Drag and Drop styling helpers
  dropzoneLabel.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzoneLabel.style.borderColor = "var(--primary-accent)";
    dropzoneLabel.style.backgroundColor = "hsla(230, 100%, 65%, 0.08)";
  });
  dropzoneLabel.addEventListener("dragleave", () => {
    dropzoneLabel.style.borderColor = "var(--card-border)";
    dropzoneLabel.style.backgroundColor = "transparent";
  });
  dropzoneLabel.addEventListener("drop", async (e) => {
    e.preventDefault();
    dropzoneLabel.style.borderColor = "var(--card-border)";
    dropzoneLabel.style.backgroundColor = "transparent";

    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      if (file.size > 1.5 * 1024 * 1024) {
        showToast("File size too large (Max 1.5MB).", "danger");
        return;
      }

      showToast("Uploading image...", "info");

      try {

        const imageUrl = await uploadImageToCloudinary(file);

        state.uploadedBase64 = imageUrl;

        imagePreview.src = imageUrl;

        dropzoneLabel.classList.add("hidden");
        previewContainer.classList.remove("hidden");

        showToast("Image uploaded successfully!", "success");

      } catch (err) {

        console.error(err);

        showToast("Image upload failed.", "danger");

      }
    } else {
      showToast("Invalid file format. Please drop an image.", "danger");
    }
  });

  // Remove uploaded image preview
  btnRemovePreview.addEventListener("click", () => {
    resetImageUploader();
    showToast("Image removed", "info");
  });



  // Form Submit Listing logic
  document.getElementById("upload-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    await publishListing();


  })
  // Modal actions
  document.getElementById("close-detail-modal").addEventListener("click", () => closeModal("detail-modal"));

  // Mock Chat
  document.getElementById("close-chat").addEventListener("click", () => closeModal("chat-overlay"));
  document.getElementById("btn-send-message").addEventListener("click", sendChatMessage);
  document.getElementById("chat-input").addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendChatMessage();
  });

  // Toggle favorite on details modal
  document.getElementById("detail-btn-fav").addEventListener("click", () => {
    if (state.activeProductId) toggleFavorite(state.activeProductId);
  });

  // Owner dashboard triggers
  document.getElementById("btn-owner-mark-sold").addEventListener("click", () => openPinPrompt("sold"));
  document.getElementById("btn-owner-delete").addEventListener("click", () => openPinPrompt("delete"));

  // PIN prompt modal buttons
  document.getElementById("close-pin-modal").addEventListener("click", () => closeModal("pin-prompt-modal"));
  document.getElementById("btn-cancel-pin").addEventListener("click", () => closeModal("pin-prompt-modal"));
  const btnMore = document.getElementById("btn-more-menu");
}






// ==========================================
// Website Suggestions Render
// ==========================================
function renderSuggestions() {
  const container = document.getElementById("suggestions-log");
  if (!container) return;
  container.innerHTML = "";

  if (state.suggestions.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">
          <i class="fa-regular fa-lightbulb"></i>
        </div>
        <h3>No suggestions yet</h3>
        <p>Be the first to suggest a website improvement!</p>
      </div>
    `;
    return;
  }

  state.suggestions.forEach(item => {
    const card = document.createElement("div");
    card.className = "suggestion-item";

    let typeDisplay = "Suggestion";
    if (item.type === "feature") typeDisplay = "Feature Request";
    if (item.type === "design") typeDisplay = "Design / UI / UX";
    if (item.type === "bug") typeDisplay = "Bug Report";

    const relativeDate = formatRelativeDate(item.createdAt);

    card.innerHTML = `
      <div class="suggestion-meta">
        <span class="suggestion-type-badge type-${item.type}">${typeDisplay}</span>
        <span class="suggestion-date">${relativeDate}</span>
      </div>
      <h4 class="suggestion-title">${escapeHTML(item.title)}</h4>
      <p class="suggestion-desc">${escapeHTML(item.description)}</p>
      <div class="suggestion-author">Submitted by: ${escapeHTML(item.author || "Anonymous")}</div>
    `;
    container.appendChild(card);
  });
}

// Start Engine on load
document.addEventListener("DOMContentLoaded", init);


if ("serviceWorker" in navigator) {

  window.addEventListener("load", () => {

    navigator.serviceWorker
      .register("/service-worker.js")
      .then(() => {

        console.log("Service Worker Registered");

      })
      .catch(err => {

        console.error(err);

      });

  });

}
