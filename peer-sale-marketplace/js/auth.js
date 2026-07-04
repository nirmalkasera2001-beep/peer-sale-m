let auth = null;
let currentUser = null;
function signInWithGoogle() {
  const provider = new firebase.auth.GoogleAuthProvider();

  return auth.signInWithPopup(provider)
    .then((result) => {
      currentUser = result.user;
      window.currentUser = result.user;

      showToast(`Welcome ${currentUser.displayName}!`, "success");

      return result.user;
    })
    .catch((error) => {
      console.error(error);
      showToast("Google Sign-In failed.", "danger");
      throw error;
    });
}
auth.onAuthStateChanged((user) => {

  if (user) {

    currentUser = user;
    window.currentUser = user;

    console.log("Logged in as:", user.displayName);

    // Show avatar
    document.getElementById("user-avatar-container")
      .classList.remove("hidden");

    document.getElementById("user-avatar").src =
      user.photoURL;

    document.getElementById("user-menu-photo").src =
      user.photoURL;

    document.getElementById("user-menu-name").innerText =
      user.displayName.split(" ")[0]; // First name only

    document.getElementById("user-menu-email").innerText =
      user.email;

  } else {

    currentUser = null;
    window.currentUser = null;

    console.log("User signed out");

    document.getElementById("user-avatar-container")
      .classList.add("hidden");

  }

});
window.auth = auth;
window.signInWithGoogle = signInWithGoogle;