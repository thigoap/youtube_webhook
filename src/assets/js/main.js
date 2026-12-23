/**
 * Minimal JS: mobile nav toggle + header scroll state + smooth in-page nav.
 * No dependencies. Respects reduced motion via CSS.
 */
(function () {
  "use strict";

  var header = document.querySelector("[data-header]");
  var toggle = document.querySelector("[data-nav-toggle]");
  var menu = document.querySelector("[data-nav-menu]");
  var navLinks = document.querySelectorAll("[data-nav-link]");

  if (!header) return;

  // Header scrolled state
  function onScroll() {
    if (window.scrollY > 10) {
      header.classList.add("is-scrolled");
    } else {
      header.classList.remove("is-scrolled");
    }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mobile menu
  if (toggle && menu) {
    function setMenu(open) {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      menu.classList.toggle("is-open", open);
      document.body.classList.toggle("nav-open", open);
      var sr = toggle.querySelector(".sr-only");
      if (sr) sr.textContent = open ? "Fechar menu" : "Abrir menu";
    }

    function closeMenu() {
      setMenu(false);
    }

    toggle.addEventListener("click", function () {
      var isOpen = toggle.getAttribute("aria-expanded") === "true";
      setMenu(!isOpen);
    });

    // Close when a nav link is clicked
    navLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        closeMenu();
      });
    });

    // Close on Escape
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        closeMenu();
        toggle.focus();
      }
    });

    // Close when clicking outside
    document.addEventListener("click", function (e) {
      var isOpen = toggle.getAttribute("aria-expanded") === "true";
      if (!isOpen) return;
      if (header.contains(e.target)) return;
      closeMenu();
    });

    // Reset menu state when resizing to desktop
    var mq = window.matchMedia("(min-width: 1120px)");
    function handleMq(e) {
      if (e.matches) {
        menu.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        document.body.classList.remove("nav-open");
        var sr = toggle.querySelector(".sr-only");
        if (sr) sr.textContent = "Abrir menu";
      }
    }
    if (mq.addEventListener) {
      mq.addEventListener("change", handleMq);
    } else if (mq.addListener) {
      mq.addListener(handleMq);
    }
  }
})();
