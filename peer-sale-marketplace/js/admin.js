function renderAdminDashboard() {

  document.getElementById("admin-total-listings").innerText =
    state.listings.length;

  document.getElementById("admin-active-listings").innerText =
    state.listings.filter(x => x.status === "active").length;

  document.getElementById("admin-sold-listings").innerText =
    state.listings.filter(x => x.status === "sold").length;

  const uniqueUsers = new Set(
    state.listings.map(x => x.ownerUID)
  );

  document.getElementById("admin-total-users").innerText =
    uniqueUsers.size;

  const container = document.getElementById("admin-listings-container");

  container.innerHTML = "";

  state.listings.forEach(item => {

    container.innerHTML += `
        <div class="admin-listing-row">

            <img src="${item.image}" class="admin-thumb">

            <div class="admin-listing-info">
                <strong>${item.title}</strong>
                ₹${item.price}
            </div>

            <div>${item.ownerName}</div>

            <div>${item.collegeName}</div>

            <div>
                <span class="admin-status ${item.status}">
                    ${item.status}
                </span>
            </div>

            <div class="admin-listing-actions">
                <button class="btn btn-danger"
                    onclick="adminDeleteListing('${item.id}')">
                    Delete
                </button>
            </div>

        </div>
        `;
  });
  loadAdminReports();
}
function adminDeleteListing(id) {

  if (!confirm("Delete this listing permanently?"))
    return;

  db.ref("listings/" + id)
    .remove()
    .then(() => {

      db.ref("reports/" + id).remove();

      showToast("Listing deleted successfully.", "success");

      renderAdminDashboard();

    })
    .catch(err => {
      console.error(err);
      showToast("Failed to delete listing.", "danger");
    });

}
function loadAdminReports() {
  console.log("Loading reports");
  const container = document.getElementById("admin-reports-container");

  container.innerHTML = "";

  db.ref("reports").once("value").then(snapshot => {

    if (!snapshot.exists()) {

      container.innerHTML = `
                <p style="color:#bbb;">
                    No reported listings.
                </p>
            `;

      return;
    }

    snapshot.forEach(child => {

      const report = child.val();

      container.innerHTML += `

            <div class="admin-report-row">

                <div class="admin-report-info">

                    <strong>${report.title}</strong><br>

                    Owner : ${report.ownerName}<br>

                    Reported By : ${report.reporterName}<br>

                    College : ${report.collegeName}

                </div>

                <div class="admin-report-actions">

                    <button
                        class="btn btn-danger"
                        onclick="adminDeleteListing('${report.listingId}')">

                        Delete Listing

                    </button>

                    <button
                        class="btn btn-secondary"
                        onclick="dismissReport('${child.key}')">

                        Dismiss

                    </button>

                </div>

            </div>

            `;

    });

  });

}
function dismissReport(reportId) {

  db.ref("reports/" + reportId)
    .remove()
    .then(() => {

      showToast("Report dismissed.", "success");

      loadAdminReports();

    });

}