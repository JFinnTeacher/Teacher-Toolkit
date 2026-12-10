"use strict";

const TeacherToolkit = (() => {
  const storagePrefix = "teacherToolkit:";

  const storage = {
    read(key, fallback = null) {
      try {
        const raw = window.localStorage.getItem(storagePrefix + key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (err) {
        console.warn("Storage read failed", err);
        return fallback;
      }
    },
    write(key, value) {
      try {
        window.localStorage.setItem(storagePrefix + key, JSON.stringify(value));
      } catch (err) {
        console.warn("Storage write failed", err);
      }
    },
    remove(key) {
      window.localStorage.removeItem(storagePrefix + key);
    },
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const secs = Math.floor(seconds % 60)
      .toString()
      .padStart(2, "0");
    return `${mins}:${secs}`;
  };

  const classListKey = "classLists";
  const defaultData = { lists: [], lastSelectedId: null };

  const ensureStructure = (value) => {
    if (!value || typeof value !== "object") {
      return { lists: [], lastSelectedId: null };
    }
    const lists = Array.isArray(value.lists) ? value.lists : [];
    const cleanedLists = lists
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const id = typeof item.id === "string" ? item.id : null;
        const name = typeof item.name === "string" ? item.name : "";
        const students = Array.isArray(item.students) ? item.students : [];
        if (!id || !name) return null;
        return {
          id,
          name,
          students: students.filter((entry) => typeof entry === "string" && entry.trim().length > 0),
        };
      })
      .filter(Boolean);

    const lastSelectedId =
      typeof value.lastSelectedId === "string" &&
      cleanedLists.some((item) => item.id === value.lastSelectedId)
        ? value.lastSelectedId
        : cleanedLists[0]?.id || null;

    return { lists: cleanedLists, lastSelectedId };
  };

  const classLists = {
    read() {
      const raw = storage.read(classListKey, defaultData);
      return ensureStructure(raw);
    },
    write(data) {
      const parsed = ensureStructure(data);
      storage.write(classListKey, parsed);
      window.dispatchEvent(
        new CustomEvent("classlists:changed", {
          detail: parsed,
        }),
      );
      return parsed;
    },
    saveList(list) {
      const current = classLists.read();
      const existingIndex = current.lists.findIndex((entry) => entry.id === list.id);
      const updatedList = {
        ...list,
        name: list.name.trim() || "Untitled class",
        students: Array.isArray(list.students)
          ? list.students.filter((entry) => typeof entry === "string" && entry.trim().length > 0)
          : [],
      };

      if (existingIndex >= 0) {
        current.lists.splice(existingIndex, 1, updatedList);
      } else {
        current.lists.push(updatedList);
      }
      current.lastSelectedId = updatedList.id;
      return classLists.write(current);
    },
    deleteList(id) {
      const current = classLists.read();
      const filtered = current.lists.filter((entry) => entry.id !== id);
      return classLists.write({
        lists: filtered,
        lastSelectedId: filtered.length ? filtered[0].id : null,
      });
    },
    setLastSelected(id) {
      const current = classLists.read();
      const exists = current.lists.some((entry) => entry.id === id);
      if (!exists) return current;
      return classLists.write({ ...current, lastSelectedId: id });
    },
    getSelectedList() {
      const current = classLists.read();
      if (!current.lastSelectedId) return null;
      return current.lists.find((entry) => entry.id === current.lastSelectedId) || null;
    },
    reset() {
      storage.remove(classListKey);
      const fresh = ensureStructure(defaultData);
      window.dispatchEvent(
        new CustomEvent("classlists:changed", {
          detail: fresh,
        }),
      );
      return fresh;
    },
  };

  return { storage, formatTime, classLists };
})();

window.TeacherToolkit = TeacherToolkit;

const initNav = () => {
  const toggleBtn = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav-menu]");

  if (!toggleBtn || !nav) return;

  toggleBtn.addEventListener("click", () => {
    const expanded = toggleBtn.getAttribute("aria-expanded") === "true";
    toggleBtn.setAttribute("aria-expanded", String(!expanded));
    nav.classList.toggle("hidden");
  });
};

const initThemeToggle = () => {
  const themeButtons = document.querySelectorAll("[data-theme-toggle]");
  if (!themeButtons.length) return;

  const getStoredTheme = () => {
    try {
      return window.localStorage.getItem("teacherToolkit:theme");
    } catch (err) {
      return null;
    }
  };

  const setStoredTheme = (value) => {
    try {
      window.localStorage.setItem("teacherToolkit:theme", value);
    } catch (err) {
      console.warn("Theme storage failed", err);
    }
  };

  const applyTheme = (mode) => {
    const theme = mode === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", theme);
    setStoredTheme(theme);
    const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
    themeButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
      const labelEl = btn.querySelector("[data-theme-label]");
      if (labelEl) {
        labelEl.textContent = label;
      } else {
        btn.textContent = label;
      }
    });
  };

  const current = getStoredTheme() || "light";
  applyTheme(current);

  themeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next =
        document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
    });
  });
};

/* ---------------- privacy & cookies notice ----------------
 * Shown as a modal on first visit and whenever the privacy notice changes
 * (bump CONSENT_VERSION). Reopened from the "Privacy & cookies" button that is
 * added under every page's title block, or from any [data-privacy-open] element.
 *
 * Essential storage (localStorage the tools need) is exempt from consent under
 * ePrivacy Art. 5(3). Google Fonts is the only optional item: it sends the
 * visitor's IP address to Google, so it loads only after "Accept all".
 * Until then pages fall back to the system font (Segoe UI on Windows).
 */
const CONSENT_KEY = "teacherToolkit:consent";
const LEGACY_CONSENT_KEY = "teacherToolkit:cookieConsent";
const CONSENT_VERSION = 1;
const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap";

const readConsent = () => {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.version === CONSENT_VERSION ? parsed : null;
  } catch {
    return null;
  }
};

const writeConsent = (fonts) => {
  try {
    window.localStorage.setItem(
      CONSENT_KEY,
      JSON.stringify({ version: CONSENT_VERSION, fonts, date: new Date().toISOString() }),
    );
    window.localStorage.removeItem(LEGACY_CONSENT_KEY);
  } catch (err) {
    console.warn("Could not store privacy choice", err);
  }
};

const loadGoogleFonts = () => {
  if (document.querySelector("link[data-google-fonts]")) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = GOOGLE_FONTS_URL;
  link.dataset.googleFonts = "";
  document.head.appendChild(link);
};

const PRIVACY_DIALOG_HTML = `
  <div class="tt-privacy-body">
    <p class="tt-section-heading">Privacy notice</p>
    <h2 id="tt-privacy-title" tabindex="-1" autofocus class="font-serif text-2xl text-dark mt-1">Privacy &amp; cookies</h2>
    <p class="text-sm text-slate-600 mt-2">
      This site uses <strong class="text-dark">no cookies, no analytics and no tracking</strong>.
      There are no accounts and no server: everything you type or upload is processed in your browser
      and never sent to us.
    </p>

    <details class="tt-collapse border-b border-slate-300 mt-4">
      <summary class="flex items-center justify-between gap-3 py-3">
        <h3 class="text-sm font-semibold text-dark">What is saved on your device (essential)</h3>
        <span class="tt-collapse-icon font-mono text-slate-500" aria-hidden="true"></span>
      </summary>
      <div class="pb-3 text-sm text-slate-600 space-y-2">
        <p>The tools use your browser's <em>local storage</em> (not cookies) to remember:</p>
        <ul class="list-disc pl-5 space-y-1">
          <li>light/dark theme</li>
          <li>class lists and student rosters you create (student names)</li>
          <li>questioning history and the timer duration</li>
          <li>your choice in this notice</li>
        </ul>
        <p>
          This stays in this browser on this device. It is strictly necessary for the tools you use, so it
          does not need consent under the ePrivacy rules. You can delete it at any time:
        </p>
        <button type="button" data-privacy-clear class="tt-privacy-btn">Clear my saved data</button>
        <p data-privacy-cleared class="hidden text-xs font-mono text-primary" role="status"></p>
      </div>
    </details>

    <details class="tt-collapse border-b border-slate-300">
      <summary class="flex items-center justify-between gap-3 py-3">
        <h3 class="text-sm font-semibold text-dark">Student information</h3>
        <span class="tt-collapse-icon font-mono text-slate-500" aria-hidden="true"></span>
      </summary>
      <div class="pb-3 text-sm text-slate-600 space-y-2">
        <p>
          Student names entered into or uploaded to the tools (class lists, CSV files) are processed only in
          your browser. They are never uploaded, so this site never receives or holds them.
        </p>
        <p>
          Teachers: follow your school's data protection policy, enter only what you need (first names are
          usually enough), and use <em>Clear my saved data</em> when you finish on a shared computer.
        </p>
      </div>
    </details>

    <details class="tt-collapse border-b border-slate-300">
      <summary class="flex items-center justify-between gap-3 py-3">
        <h3 class="text-sm font-semibold text-dark">Services that see your IP address</h3>
        <span class="tt-collapse-icon font-mono text-slate-500" aria-hidden="true"></span>
      </summary>
      <div class="pb-3 text-sm text-slate-600 space-y-2">
        <p>Loading any web page shares your IP address with the servers that deliver it:</p>
        <ul class="list-disc pl-5 space-y-1">
          <li>
            <strong class="text-dark">GitHub Pages</strong> hosts the site and may log IP addresses for
            security (<a class="text-primary underline hover:no-underline" href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">GitHub Privacy Statement</a>). Essential.
          </li>
          <li>
            <strong class="text-dark">Tailwind CSS CDN</strong> supplies the page styling. Essential.
          </li>
          <li>
            <strong class="text-dark">Google Fonts</strong> supplies the Inter typeface.
            <em>Optional</em>: loaded only if you choose <em>Accept all</em>. Otherwise your system font is used
            (<a class="text-primary underline hover:no-underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>).
          </li>
        </ul>
      </div>
    </details>

    <details class="tt-collapse border-b border-slate-300">
      <summary class="flex items-center justify-between gap-3 py-3">
        <h3 class="text-sm font-semibold text-dark">Your choices &amp; contact</h3>
        <span class="tt-collapse-icon font-mono text-slate-500" aria-hidden="true"></span>
      </summary>
      <div class="pb-3 text-sm text-slate-600 space-y-2">
        <p>
          This site does not collect or keep any personal data about you, so there is nothing held about you
          to request or delete. Anything saved on your device is under your control (see above), and you can
          change your choice here at any time from the <em>Privacy &amp; cookies</em> link at the foot of every page.
        </p>
        <p>
          Questions: open an issue on the
          <a class="text-primary underline hover:no-underline" href="https://github.com/JFinnTeacher/Teacher-Toolkit/issues" target="_blank" rel="noopener">GitHub repository</a>.
        </p>
      </div>
    </details>
  </div>
  <div class="tt-privacy-actions">
    <button type="button" data-privacy-choice="essential" class="tt-privacy-btn">Essential only</button>
    <button type="button" data-privacy-choice="all" class="tt-privacy-btn">Accept all</button>
  </div>
`;

const initPrivacy = () => {
  // Remove the old per-page banner if a page still has it.
  document.querySelectorAll("[data-cookie-banner]").forEach((el) => el.remove());

  const consent = readConsent();
  if (consent?.fonts) loadGoogleFonts();

  const dialog = document.createElement("dialog");
  dialog.className = "tt-privacy";
  dialog.setAttribute("aria-labelledby", "tt-privacy-title");
  dialog.innerHTML = PRIVACY_DIALOG_HTML; // static markup, no user input
  document.body.appendChild(dialog);

  const supportsDialog = typeof dialog.showModal === "function";
  const open = () => {
    if (dialog.open) return;
    if (supportsDialog) dialog.showModal();
    else dialog.setAttribute("open", "");
  };
  const close = () => {
    if (supportsDialog) dialog.close();
    else dialog.removeAttribute("open");
  };

  // Esc must not dismiss the first-visit notice without a choice.
  dialog.addEventListener("cancel", (event) => {
    if (!readConsent()) event.preventDefault();
  });

  dialog.querySelectorAll("[data-privacy-choice]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const fonts = btn.dataset.privacyChoice === "all";
      writeConsent(fonts);
      if (fonts) {
        loadGoogleFonts();
      } else {
        document.querySelector("link[data-google-fonts]")?.remove();
      }
      close();
    });
  });

  const clearBtn = dialog.querySelector("[data-privacy-clear]");
  const clearedMsg = dialog.querySelector("[data-privacy-cleared]");
  clearBtn.addEventListener("click", () => {
    const ok = window.confirm(
      "Delete everything this site has saved in this browser (class lists, rosters, history, settings)? This cannot be undone.",
    );
    if (!ok) return;
    let count = 0;
    try {
      Object.keys(window.localStorage)
        .filter((key) => key.startsWith("teacherToolkit:"))
        .forEach((key) => {
          window.localStorage.removeItem(key);
          count += 1;
        });
    } catch (err) {
      console.warn("Could not clear saved data", err);
    }
    document.querySelector("link[data-google-fonts]")?.remove();
    clearedMsg.textContent = `Cleared ${count} saved item${count === 1 ? "" : "s"}. Reload the page to finish.`;
    clearedMsg.classList.remove("hidden");
  });

  // "Privacy & cookies" link under every page's title block.
  document.querySelectorAll(".tt-title-block").forEach((block) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tt-privacy-link";
    btn.textContent = "Privacy & cookies";
    btn.dataset.privacyOpen = "";
    block.insertAdjacentElement("afterend", btn);
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-privacy-open]")) open();
  });

  if (!consent) open();
};

const initClasslistCount = () => {
  const el = document.getElementById("classlist-count");
  if (!el) return;
  const toolkit = window.TeacherToolkit;
  if (!toolkit?.classLists) return;

  const update = () => {
    const data = toolkit.classLists.read();
    el.textContent = String(data.lists?.length ?? 0);
  };

  update();
  window.addEventListener("classlists:changed", update);
};

document.addEventListener("DOMContentLoaded", () => {
  initNav();
  initThemeToggle();
  initPrivacy();
  initClasslistCount();
});
