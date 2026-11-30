/*
  Author: Omar Cortez
  File: site.js
  Date: November 21, 2026
*/

document.addEventListener("DOMContentLoaded", () => {
  const body = document.body;
  const menuButton = document.querySelector("[data-menu-button]");
  const siteNav = document.querySelector("[data-site-nav]");

  document.querySelectorAll("[data-current-year]").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });

  if (menuButton && siteNav) {
    body.classList.add("menu-ready");

    const closeMenu = () => {
      siteNav.classList.remove("is-open");
      menuButton.setAttribute("aria-expanded", "false");
    };

    menuButton.addEventListener("click", () => {
      const isOpen = siteNav.classList.toggle("is-open");
      menuButton.setAttribute("aria-expanded", String(isOpen));
    });

    siteNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
        menuButton.focus();
      }
    });
  }

  const filterButtons = document.querySelectorAll("[data-filter]");
  const projectCards = document.querySelectorAll("[data-category]");
  const filterStatus = document.querySelector("[data-filter-status]");

  if (filterButtons.length && projectCards.length) {
    filterButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const selectedFilter = button.dataset.filter;
        let visibleCount = 0;

        filterButtons.forEach((filterButton) => {
          filterButton.setAttribute("aria-pressed", String(filterButton === button));
        });

        projectCards.forEach((card) => {
          const categories = card.dataset.category.split(" ");
          const isVisible = selectedFilter === "all" || categories.includes(selectedFilter);
          card.classList.toggle("is-hidden", !isVisible);

          if (isVisible) {
            visibleCount += 1;
          }
        });

        if (filterStatus) {
          filterStatus.textContent = `${visibleCount} project${visibleCount === 1 ? "" : "s"} shown.`;
        }
      });
    });
  }

  const contactForm = document.querySelector("[data-contact-form]");
  const formStatus = document.querySelector("[data-form-status]");

  if (contactForm && formStatus) {
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();

      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        formStatus.textContent = "Please complete the required fields before sending your message.";
        return;
      }

      formStatus.textContent = "Thanks. This portfolio prototype received your message interaction, but it does not send or store form data.";
      contactForm.reset();
    });
  }
});
