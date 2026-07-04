async function uploadImageToCloudinary(file) {

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", "hostelstuff");

    const response = await fetch(
        "https://api.cloudinary.com/v1_1/vxtmuprx/image/upload",
        {
            method: "POST",
            body: formData
        }
    );

    const data = await response.json();

    return data.secure_url;
}
async function publishListing() {
    const title = document.getElementById("item-title").value.trim();
    const price = parseFloat(document.getElementById("item-price").value);
    const category = document.getElementById("item-category").value;
    const condition = document.getElementById("item-condition").value;
    const desc = document.getElementById("item-desc").value.trim();

    const sellerName = firebase.auth().currentUser.displayName;
    const sellerEmail = firebase.auth().currentUser.email;

    const college = document.getElementById("owner-college").value.trim();
    const sellerPhone = document.getElementById("owner-phone").value.trim();

    // Check mandatory image upload
    if (!state.uploadedBase64) {
        showToast("Please upload a real condition image of your product!", "danger");
        return;
    }

    if (!title || isNaN(price) || !category || !desc || !sellerName || !sellerEmail || !sellerPhone || !college) {
        showToast("Please fill out all required fields", "danger");
        return;
    }


    const newProduct = {
        id: "listing-" + Date.now(),
        title: title,
        price: price,
        category: category,
        description: desc,
        condition: condition,

        ownerName: sellerName,
        ownerEmail: sellerEmail,
        ownerUID: firebase.auth().currentUser.uid,
        ownerPhoto: firebase.auth().currentUser.photoURL,

        collegeName: college,
        ownerPhone: sellerPhone,

        image: state.uploadedBase64,
        status: "active",
        isUserAdded: true,
        views: 0,
        createdAt: Date.now(),
        expiresAt: Date.now() + (14 * 24 * 60 * 60 * 1000)
    };
    try {
        console.log(newProduct);
        await db.ref("listings/" + newProduct.id).set(newProduct);

        closeModal("upload-modal");
        document.getElementById("upload-form").reset();
        resetImageUploader();
        showToast("Product listing published successfully!", "success");

        state.currentTab = "my-listings";
        render();

    } catch (error) {
        console.error(error);
        showToast("Failed to publish listing.", "danger");
    }
}
function resetImageUploader() {

    document.getElementById("image-input").value = "";

    state.uploadedBase64 = null;

    document.getElementById("image-preview").src = "";

    document.getElementById("preview-container")
        .classList.add("hidden");

    document.getElementById("dropzone-label")
        .classList.remove("hidden");

}