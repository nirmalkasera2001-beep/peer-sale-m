function openDetailsModal(id) {

  const item = state.listings.find(x => x.id === id);
  if (!item) return;

  state.activeProductId = id;

  // ===============================
  // VIEW COUNTER
  // ===============================
  const currentUser = firebase.auth().currentUser;

  if (currentUser && currentUser.uid !== item.ownerUID) {

    const viewerRef =
      db.ref("listings/" + id + "/viewers/" + currentUser.uid);

    viewerRef.once("value").then(snapshot => {

      if (!snapshot.exists()) {

        Promise.all([
          viewerRef.set(true),
          db.ref("listings/" + id + "/views")
            .transaction(v => (v || 0) + 1)
        ]).then(results => {

          document.getElementById("detail-views-tag").innerText =
            `👁 ${results[1].snapshot.val()} Views`;

        });

      } else {

        document.getElementById("detail-views-tag").innerText =
          `👁 ${item.views || 0} Views`;

      }

    });

  } else {

    document.getElementById("detail-views-tag").innerText =
      `👁 ${item.views || 0} Views`;

  }

  // ===============================
  // IMAGE
  // ===============================
  document.getElementById("detail-image").src = item.image;

  document.getElementById("detail-image").onerror = function () {
    this.src =
      "https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=800&auto=format&fit=crop";
  };

  // ===============================
  // BASIC DETAILS
  // ===============================
  document.getElementById("detail-title").innerText = item.title;

  document.getElementById("detail-category-badge").innerText =
    item.category;

  document.getElementById("detail-desc").innerText =
    item.description;

  document.getElementById("detail-seller-name").innerText =
    item.ownerName;

  document.getElementById("detail-seller-college").innerText =
    item.collegeName || "Unknown College";

  document.getElementById("detail-condition").innerText =
    item.condition;

  document.getElementById("detail-age-tag").innerText =
    `Listed ${formatRelativeDate(item.createdAt)}`;

  const priceStr = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(item.price);

  document.getElementById("detail-price").innerText = priceStr;

  // ===============================
  // FAVORITES
  // ===============================
  const isFav = state.favorites.includes(item.id);

  const detailFavBtn =
    document.getElementById("detail-btn-fav");

  detailFavBtn.className =
    `btn-favorite-toggle ${isFav ? "active" : ""}`;

  detailFavBtn.innerHTML =
    `<i class="${isFav ? "fa-solid" : "fa-regular"} fa-heart"></i>`;

  // ===============================
  // BUYER / OWNER ACTIONS
  // ===============================
  const buyerActions =
    document.getElementById("buyer-actions");

  const ownerActions =
    document.getElementById("owner-actions");

  if (item.status === "active") {

    buyerActions.innerHTML = `
      <button class="btn btn-primary-gradient w-100" id="btn-contact-seller">
        <i class="fa-solid fa-message"></i>
        Contact Owner
      </button>

      <div class="buyer-alternative-contact">

        <a href="mailto:${item.ownerEmail}?subject=Inquiry:${encodeURIComponent(item.title)}"
           class="contact-link">

          <i class="fa-regular fa-envelope"></i>
          Email Seller

        </a>

        <a href="tel:${item.ownerPhone}"
           class="contact-link">

          <i class="fa-solid fa-phone"></i>
          Call / WhatsApp

        </a>

      </div>

      <button class="btn btn-flag" id="btn-report-sold-dyn">
        <i class="fa-solid fa-flag"></i>
        Report as Already Sold
      </button>
    `;

    document
      .getElementById("btn-contact-seller")
      .addEventListener("click", () => openChatWindow(item));

    document
      .getElementById("btn-report-sold-dyn")
      .addEventListener("click", () => reportListingAsSold(item.id));

  } else {

    let alertText = "Unavailable";

    if (item.status === "sold")
      alertText = "Sold";

    if (item.status === "flagged")
      alertText = "Reported Sold";

    if (item.status === "expired")
      alertText = "Expired";

    buyerActions.innerHTML = `
      <div class="seller-card">

        <h4>${alertText}</h4>

        <p>
          This listing is no longer available.
        </p>

      </div>
    `;
  }

  // ===============================
  // OWNER CONTROLS
  // ===============================
  if (
    currentUser &&
    item.ownerUID &&
    currentUser.uid === item.ownerUID
  ) {

    ownerActions.classList.remove("hidden");

  } else {

    ownerActions.classList.add("hidden");

  }

  openModal("detail-modal");
}
function openChatWindow(item) {
  document.getElementById("chat-seller-title").innerText = item.ownerName;
  document.getElementById("chat-product-name").innerText = item.title;

  const chatBody = document.getElementById("chat-body");
  chatBody.innerHTML = `
    <div class="message-system">
      <span>Inquiry regarding: <strong>${item.title}</strong></span>
    </div>
    <div class="message message-received">
      <div class="message-text">Hi! Thanks for checking out my listing. How can I help you?</div>
      <div class="message-time">${formatCurrentTime()}</div>
    </div>
  `;

  openModal("chat-overlay");
  document.getElementById("chat-input").focus();
}

function sendChatMessage() {
  const input = document.getElementById("chat-input");
  const val = input.value.trim();
  if (val === "") return;

  const chatBody = document.getElementById("chat-body");

  // Append user message
  const userMsg = document.createElement("div");
  userMsg.className = "message message-sent";
  userMsg.innerHTML = `
    <div class="message-text">${escapeHTML(val)}</div>
    <div class="message-time">${formatCurrentTime()}</div>
  `;
  chatBody.appendChild(userMsg);

  chatBody.scrollTop = chatBody.scrollHeight;
  input.value = "";

  // Simulate seller response
  setTimeout(() => {
    const item = state.listings.find(x => x.id === state.activeProductId);
    let replyText = `Hey! I am currently in class/study group, but you can shoot me a text or call at ${item ? item.ownerPhone : 'my number'} to organize a quick pickup.`;

    const lower = val.toLowerCase();
    if (lower.includes("available") || lower.includes("still have")) {
      replyText = `Yes, it is still available! A few people have asked, but first come, first served. When would you like to drop by?`;
    } else if (lower.includes("price") || lower.includes("negotiable") || lower.includes("cheaper") || lower.includes("discount")) {
      replyText = `I might be willing to go slightly lower, but please make a reasonable offer. What price are you thinking?`;
    } else if (lower.includes("condition") || lower.includes("defect") || lower.includes("scratch")) {
      replyText = `It is in ${item ? item.condition.toLowerCase() : 'good'} condition. I uploaded the actual photo so you can see its exact current shape!`;
    }

    const sellerMsg = document.createElement("div");
    sellerMsg.className = "message message-received";
    sellerMsg.innerHTML = `
      <div class="message-text">${replyText}</div>
      <div class="message-time">${formatCurrentTime()}</div>
    `;
    chatBody.appendChild(sellerMsg);
    chatBody.scrollTop = chatBody.scrollHeight;
  }, 1200);
}
function reportListingAsSold(id) {

  const user = firebase.auth().currentUser;

  if (!user) {
    showToast("Please sign in first.", "warning");
    return;
  }

  const listing = state.listings.find(x => x.id === id);

  if (!listing) return;

  if (listing.ownerUID === user.uid) {
    showToast("You cannot report your own listing.", "warning");
    return;
  }

  if (!confirm("Report this listing as already sold?")) return;
  console.log(listing);
  console.log("Listing object:", listing);
  console.log("ownerUID =", listing.ownerUID);
  db.ref("reports/" + id).set({

    listingId: id,
    title: listing.title,
    image: listing.image,
    ownerUID: listing.ownerUID,
    ownerName: listing.ownerName,
    collegeName: listing.collegeName,

    reportedBy: user.uid,
    reporterName: user.displayName,

    createdAt: Date.now()

  }).then(() => {

    showToast("Report submitted successfully.", "success");

  }).catch(err => {

    console.error(err);
    showToast("Unable to submit report.", "danger");

  });

}