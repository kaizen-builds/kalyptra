// k7: puts "Powered by ZAMA" next to the logo in the app, and keeps it there when React redraws the header.
(function () {
  function add() {
    document.querySelectorAll(".app .brand, .claim .brand").forEach(function (b) {
      if (b.querySelector(".k7-zby") || (b.nextElementSibling && b.nextElementSibling.classList.contains("k7-zby"))) return;
      var z = document.createElement("span");
      z.className = "k7-zby";
      z.innerHTML = "Powered by <b>ZAMA</b>";
      b.appendChild(z);
    });
  }
  new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("DOMContentLoaded", add);
})();
