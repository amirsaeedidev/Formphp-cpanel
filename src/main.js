const $ = (id) => document.getElementById(id);
const PREVIEW_MODE = location.hostname.endsWith("github.io") || new URLSearchParams(location.search).has("preview");
const previewNotice = document.querySelector(".preview-notice");
if (previewNotice) previewNotice.hidden = !PREVIEW_MODE;
const state = {
  config: null, catalog: null, service: null, date: null, time: null,
  receipt: null, receiptData: null, receiptReference: "", receiptPhone: "", receiptStatus: null, turnstileId: null, turnstileToken: "",
  busy: false, calendar: [], calendarRequest: 0, slotsRequest: 0,
  realtimeClient: null, realtimeChannel: null, realtimeConnected: false, realtimeFallbackTimer: null,
};

function clearReceipt() {
  if (state.receiptPreviewUrl) {
    try { URL.revokeObjectURL(state.receiptPreviewUrl); } catch (_) {}
  }
  state.receiptPreviewUrl = null;
  state.receipt = null;
  state.receiptData = null;
  const input = $("receiptInput");
  if (input) input.value = "";
  const preview = $("receiptPreview");
  if (preview) {
    preview.classList.remove("is-visible");
    preview.hidden = true;
  }
  const image = $("previewImage");
  if (image) image.removeAttribute("src");
  const uploadArea = $("uploadArea");
  if (uploadArea) uploadArea.hidden = false;
  const error = $("receiptError");
  if (error) error.textContent = "";
}
const money = (value) => new Intl.NumberFormat("fa-IR").format(Number(value || 0)) + " تومان";
const fa = (value) => String(value).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
const en = (value) => String(value).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
function renderAnimatedCardNumber(value) {
  const output = $("cardNumber");
  if (!output) return;
  const formatted = String(value ?? "");
  output.replaceChildren();
  output.dataset.rawValue = formatted;
  output.setAttribute("aria-label", formatted);
  Array.from(formatted).forEach((character, index) => {
    if (!/^[0-9]$/.test(character)) {
      output.append(document.createTextNode(character));
      return;
    }
    const digit = Number(character);
    const wrapper = document.createElement("span");
    wrapper.className = "card-number-roll";
    wrapper.setAttribute("aria-hidden", "true");
    const track = document.createElement("span");
    track.className = "card-number-roll-track";
    for (let value = 0; value <= digit; value += 1) {
      const cell = document.createElement("span");
      cell.textContent = String(value);
      track.append(cell);
    }
    wrapper.append(track);
    output.append(wrapper);
    requestAnimationFrame(() => {
      track.style.transitionDelay = `${Math.min(index * 18, 320)}ms`;
      track.style.transform = `translateY(-${digit * 1.12}em)`;
    });
  });
}
const toast = (message) => {
  const el = $("toast"); if (!el) return;
  el.textContent = message; el.classList.add("is-visible");
  setTimeout(() => el.classList.remove("is-visible"), 3200);
};
async function api(path, options = {}) {
  if (PREVIEW_MODE) {
    if (path === "/api/config") return { configured: true, supabaseUrl: "", publishableKey: "", turnstileSiteKey: "" };
    if (path === "/api/catalog") return previewCatalog;
    if (path === "/api/lookup") {
      let payload = {};
      try { payload = typeof options.body === "string" ? JSON.parse(options.body) : (options.body || {}); } catch {}
      if (String(payload.reference || "").toUpperCase() === "DT-DEMO-001") {
        return {
          appointments: [{
            status: "confirmed",
            service_title: "کوتاهی مو",
            starts_at: salonDate() + "T16:00:00+03:30"
          }]
        };
      }
      return { appointments: [] };
    }
    if (path.startsWith("/api/calendar?")) {
      const start = new URLSearchParams(path.split("?")[1]).get("start_date") || salonDate();
      return { dates: Array.from({ length: 10 }, (_, i) => ({ date: addDays(start, i), is_available: i !== 4, reason: i === 4 ? "تعطیل" : "" })) };
    }
    if (path.startsWith("/api/slots?")) {
      const date = new URLSearchParams(path.split("?")[1]).get("date") || salonDate();
      return { slots: ["09:00","10:00","11:30","13:00","14:30","16:00","17:30"].map((time, i) => ({ starts_at: date + "T" + time + ":00+03:30", is_available: i !== 3, reason: i === 3 ? "رزرو شده" : "" })) };
    }
    return { preview: true };
  }
  const response = await fetch(path, { ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || "خطا در ارتباط با سرور");
  return data;
}
const previewCatalog = {
  max_advance_days: 9,
  business: {
    name: "استودیو دیتادیت",
    phone: "09120000000",
    call_button_enabled: true,
    instagram_url: "https://instagram.com/",
    timezone: "Asia/Tehran",
    form: {
      theme_id: "cream_brown",
      title: "نوبت خود را آنلاین رزرو کنید",
      subtitle: "خدمت موردنظرتان را انتخاب کنید و در چند قدم نوبت بگیرید."
    },
    location: {
      address: "تهران، خیابان ولیعصر، کوچه نمونه، پلاک ۱۲ (موقعیت نمایشی)",
      latitude: 35.7000,
      longitude: 51.4000,
      image_url: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=85"
    },
    gallery: [
      "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1200&q=85",
      "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=1200&q=85"
    ],
    payment: {
      enabled: true,
      bank_name: "بانک نمونه",
      card_number: "0000 0000 0000 0000",
      card_holder: "نام نمایشی صاحب حساب",
      instructions: "این اطلاعات پرداخت ساختگی است و فقط برای مشاهده ظاهر فرم نمایش داده می‌شود."
    }
  },
  gallery: [],
  services: [
    {
      id: "preview-cut",
      title: "کوتاهی مو",
      description: "مدل کلاسیک و مدرن · ۳۰ دقیقه",
      duration_minutes: 30,
      price_toman: 180000,
      deposit_toman: 50000,
      image_url: "https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=900&q=85"
    },
    {
      id: "preview-beard",
      title: "اصلاح و فرم‌دهی ریش",
      description: "اصلاح دقیق و فرم‌دهی · ۲۰ دقیقه",
      duration_minutes: 20,
      price_toman: 120000,
      deposit_toman: 0,
      image_url: "https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=900&q=85"
    },
    {
      id: "preview-combo",
      title: "پکیج مو و ریش",
      description: "کوتاهی، اصلاح و استایل · ۵۰ دقیقه",
      duration_minutes: 50,
      price_toman: 260000,
      deposit_toman: 70000,
      image_url: "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=900&q=85"
    },
    {
      id: "preview-style",
      title: "استایل و حالت‌دهی مو",
      description: "براشینگ و حالت‌دهی حرفه‌ای · ۲۵ دقیقه",
      duration_minutes: 25,
      price_toman: 150000,
      deposit_toman: 30000,
      image_url: "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=900&q=85"
    }
  ]
};
function salonDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: state.catalog?.business?.timezone || "Asia/Tehran", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function addDays(iso, count) {
  const [y,m,d] = iso.split("-").map(Number); const date = new Date(Date.UTC(y,m-1,d+count));
  return date.toISOString().slice(0,10);
}
function isValidIsoDate(value) {
  const iso = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const parsed = new Date(iso + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === iso;
}
function clearTimeOptions(message = "ابتدا خدمت و روز را انتخاب کنید", detail = "ساعت‌های واقعی از سرور دریافت می‌شوند.") {
  state.time = null;
  const grid = $("timeGrid");
  if (grid) { grid.replaceChildren(); grid.hidden = true; }
  const loading = $("slotsLoading");
  if (loading) loading.hidden = true;
  const empty = $("emptyState");
  if (empty) {
    empty.hidden = false;
    const heading = empty.querySelector("strong");
    const paragraph = empty.querySelector("p");
    if (heading) heading.textContent = message;
    if (paragraph) paragraph.textContent = detail;
  }
  const selectedLabel = $("selectedDateLabel");
  if (selectedLabel) selectedLabel.textContent = state.date ? formatDate(state.date) : "ابتدا خدمت و روز را انتخاب کنید";
  updateSubmit();
}
function formatDate(iso) {
  const date = new Date(iso + "T12:00:00Z");
  return new Intl.DateTimeFormat("fa-IR", { timeZone: state.catalog?.business?.timezone || "Asia/Tehran", weekday: "short", day: "numeric", month: "short" }).format(date);
}
function applyFormTheme(themeId) {
  const themes = {
    pastel_pink: { brass: "#D98EAD", clay: "#A64D72", pine: "#8C4565", ink: "#493541", smoke: "#FFF7FA", line: "rgba(73,53,65,.12)", muted: "rgba(73,53,65,.62)", dark: false },
    cream_brown: { brass: "#C69249", clay: "#9E5541", pine: "#154038", ink: "#2B211B", smoke: "#F7F0E7", line: "rgba(43,33,27,.12)", muted: "rgba(43,33,27,.60)", dark: false },
    purple: { brass: "#9B78D0", clay: "#7651A8", pine: "#5B3D86", ink: "#352846", smoke: "#F7F3FC", line: "rgba(53,40,70,.12)", muted: "rgba(53,40,70,.60)", dark: false },
    white: { brass: "#64748B", clay: "#475569", pine: "#334155", ink: "#1E293B", smoke: "#F8FAFC", line: "rgba(30,41,59,.12)", muted: "rgba(30,41,59,.60)", dark: false },
    black: { brass: "#D5D5D5", clay: "#A9A9A9", pine: "#FFFFFF", ink: "#F4F4F5", smoke: "#111214", line: "rgba(255,255,255,.13)", muted: "rgba(255,255,255,.62)", dark: true },
  };
  const theme = themes[themeId] || themes.pastel_pink;
  const root = document.documentElement;
  root.style.setProperty("--brass", theme.brass);
  root.style.setProperty("--clay", theme.clay);
  root.style.setProperty("--pine", theme.pine);
  root.style.setProperty("--ink", theme.ink);
  root.style.setProperty("--smoke", theme.smoke);
  root.style.setProperty("--line", theme.line);
  root.style.setProperty("--muted", theme.muted);
  root.style.setProperty("--danger", theme.clay);
  root.dataset.formTheme = themes[themeId] ? themeId : "pastel_pink";
  root.style.colorScheme = theme.dark ? "dark" : "light";
}

let deferredPwaInstall = null;
let pwaInstallAccepted = false;
const pwaIsIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const pwaIsInstalled = () =>
  pwaInstallAccepted ||
  Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
  navigator.standalone === true;

function pwaThemeColor(id) {
  return ({
    pastel_pink: "#d98da8",
    pastel_purple: "#a18bd0",
    cream_brown: "#85837f",
    white: "#f8fafc",
    black: "#111214",
  })[id] || "#85837f";
}

function updatePwaIdentity(business = {}) {
  const name = String(business.name || "رزرو نوبت").trim().slice(0, 70) || "رزرو نوبت";
  const theme = pwaThemeColor(business.form?.theme_id || "pastel_pink");
  const logo = safeUrl(business.logo_url) || new URL("./assets/favicon.svg", location.href).href;
  const manifestLink = $("pwaManifestLink");

  if (manifestLink && !PREVIEW_MODE) manifestLink.href = "./api/manifest";
  document.title = name + " | رزرو نوبت";
  $("appleMobileTitle")?.setAttribute("content", name);
  $("pwaThemeColor")?.setAttribute("content", theme);
  $("pwaAppleIcon")?.setAttribute("href", logo);
  $("faviconLink")?.setAttribute("href", logo);
  refreshPwaInstallUI();
}

function refreshPwaInstallUI() {
  const section = $("pwaInstallSection");
  const button = $("pwaInstallButton");
  if (!section || !button) return;
  const installed = pwaIsInstalled();
  section.hidden = installed;
  button.hidden = installed;
  button.disabled = false;
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPwaInstall = event;
  refreshPwaInstallUI();
});

window.addEventListener("appinstalled", () => {
  deferredPwaInstall = null;
  pwaInstallAccepted = true;
  refreshPwaInstallUI();
});

$("pwaInstallButton")?.addEventListener("click", async () => {
  if (pwaIsInstalled()) {
    refreshPwaInstallUI();
    return;
  }
  if (!deferredPwaInstall) {
    toast(pwaIsIos
      ? "برای نصب در Safari، اشتراک‌گذاری و سپس «افزودن به صفحه اصلی» را انتخاب کنید."
      : "از منوی مرورگر گزینه «افزودن به صفحه اصلی» یا «Install app» را انتخاب کنید.");
    return;
  }

  const installEvent = deferredPwaInstall;
  const button = $("pwaInstallButton");
  if (button) button.disabled = true;
  try {
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice?.outcome === "accepted") pwaInstallAccepted = true;
  } catch (error) {
    console.warn("[PWA] Install prompt failed", error);
    toast("نصب اپلیکیشن از این مرورگر در دسترس نیست.");
  } finally {
    deferredPwaInstall = null;
    refreshPwaInstallUI();
  }
});

if ("serviceWorker" in navigator &&
    (location.protocol === "https:" || location.hostname === "localhost")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" })
      .then((registration) => registration.update())
      .catch((error) => console.warn("[PWA] Service worker registration failed", error));
  });
}

function renderBrand(business = {}) {
  const previewTheme = PREVIEW_MODE ? new URLSearchParams(location.search).get("theme") : null;
  applyFormTheme(previewTheme || business.form?.theme_id || "pastel_pink");
  updatePwaIdentity(business);
  const name = business.name || "آرایشگاه";
  $("brandName").textContent = name;
  const tagline = String(business.slogan || business.tagline || business.form?.brand_subtitle || business.form?.slogan || "").trim();
  const brandSubtitle = $("brandSubtitle");
  if (brandSubtitle) { brandSubtitle.textContent = tagline; brandSubtitle.hidden = !tagline; brandSubtitle.classList.toggle("brand-subtitle", Boolean(tagline)); }
  $("pageTitle").textContent = business.form?.title || "نوبت خود را ثبت کنید";
  $("pageSubtitle").textContent = business.form?.subtitle || "خدمت، روز و ساعت مناسب خود را انتخاب کنید.";

  const mark = $("brandMark");
  const initial = name.trim().slice(0,1) || "ن";
  mark.textContent = initial;
  const logo = safeUrl(business.logo_url);
  if (logo) {
    const logoImage = document.createElement("img");
    logoImage.src = logo;
    logoImage.alt = "";
    logoImage.width = 54;
    logoImage.height = 54;
    logoImage.addEventListener("error", () => {
      if (mark.contains(logoImage)) mark.textContent = initial;
    }, { once: true });
    mark.replaceChildren(logoImage);
  }

  const instagram = safeUrl(business.instagram_url);
  const instagramElement = $("instagramLink");
  if (instagramElement) {
    instagramElement.hidden = false;
    if (instagram) {
      instagramElement.href = instagram;
      instagramElement.classList.remove("is-disabled");
      instagramElement.removeAttribute("aria-disabled");
      instagramElement.title = "صفحه اینستاگرام مجموعه";
    } else {
      instagramElement.removeAttribute("href");
      instagramElement.classList.add("is-disabled");
      instagramElement.setAttribute("aria-disabled", "true");
      instagramElement.title = "لینک اینستاگرام ثبت نشده است";
    }
  }

  // Normalize Persian/Arabic digits before building the tel: URL; these may be pasted into salon settings.
  const phoneRaw = String(business.phone || business.mobile || business.contact_phone || business.phone_number || business.business_phone || "").trim();
  const phoneAscii = phoneRaw.replace(/[۰-۹٠-٩]/g, (digit) => {
    const faDigits = "۰۱۲۳۴۵۶۷۸۹";
    const arDigits = "٠١٢٣٤٥٦٧٨٩";
    const index = faDigits.indexOf(digit);
    return String(index >= 0 ? index : arDigits.indexOf(digit));
  });
  const phoneHref = phoneAscii.replace(/[^+\\d]/g, "");
  const callButton = $("floatingCallButton");
  if (callButton) { callButton.hidden = business.call_button_enabled === false || !phoneHref || phoneHref.replace(/\D/g, "").length < 7; callButton.href = callButton.hidden ? "#" : `tel:${phoneHref}`; callButton.setAttribute("aria-label", callButton.hidden ? "تماس در دسترس نیست" : `تماس با ${name}`); }

  // Reset the previous gallery before applying the latest Realtime catalog.
  if (galleryTimer) window.clearInterval(galleryTimer);
  galleryTimer = null;
  if (galleryVisibilityHandler) document.removeEventListener("visibilitychange", galleryVisibilityHandler);
  galleryVisibilityHandler = null;
  galleryImages = [];
  galleryIndex = 0;
  $("gallerySection").hidden = true;
  $("galleryGrid").replaceChildren();
  $("galleryDots").replaceChildren();
  const galleryItems = Array.isArray(business.gallery) ? business.gallery : [];
  const images = galleryItems.slice(0, 12).map((item) =>
    safeUrl(typeof item === "string" ? item : (item && typeof item === "object" ? item.url : ""))
  ).filter(Boolean);
  if (images.length) {
    $("gallerySection").hidden = false;
    renderGalleryCarousel(images);
  }

  const locationData = business.location || {};
  const latitude = Number(locationData.latitude);
  const longitude = Number(locationData.longitude);
  const hasCoordinates = Number.isFinite(latitude) && Number.isFinite(longitude) &&
    latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180 &&
    !(latitude === 0 && longitude === 0);
  const hasLocation = Boolean(
    String(locationData.address || "").trim() ||
    hasCoordinates ||
    safeUrl(locationData.image_url)
  );
  $("locationSection").hidden = !hasLocation;
  const imageUrl = safeUrl(locationData.image_url);
  const cardImage = $("locationCardImage");
  if (cardImage) {
    cardImage.onerror = null;
    cardImage.hidden = !imageUrl;
    cardImage.style.display = imageUrl ? "" : "none";
    if (imageUrl) {
      cardImage.onerror = () => {
        cardImage.hidden = true;
        cardImage.style.display = "none";
      };
      cardImage.src = imageUrl;
    } else {
      cardImage.removeAttribute("src");
    }
  }
  const sheetImageWrap = $("locationSheetImageWrap");
  const sheetImage = $("locationSheetImage");
  if (sheetImageWrap && sheetImage) {
    sheetImage.onerror = null;
    sheetImageWrap.hidden = !imageUrl;
    sheetImage.hidden = !imageUrl;
    sheetImage.style.display = imageUrl ? "" : "none";
    if (imageUrl) {
      sheetImage.onerror = () => {
        sheetImage.hidden = true;
        sheetImage.style.display = "none";
        sheetImageWrap.hidden = true;
      };
      sheetImage.src = imageUrl;
    } else {
      sheetImage.removeAttribute("src");
    }
  }

  if (!hasLocation) {
    $("locationSheetLinks").replaceChildren();
    return;
  }
  $("locationTitle").textContent = `مسیریابی تا ${name}`;
  $("locationAddress").textContent = locationData.address || "موقعیت جغرافیایی مجموعه";
  $("locationSheetTitle").textContent = `موقعیت ${name}`;
  $("locationSheetAddress").textContent = locationData.address || "برای مشاهده مسیر، یکی از مسیریاب‌ها را انتخاب کنید.";

  const navSettings = locationData.navigation_services && typeof locationData.navigation_services === "object"
    ? locationData.navigation_services : {};
  const labels = { google_maps: "Google Maps", waze: "Waze", snapp: "اسنپ", tapsi: "تپسی", balad: "بلد", neshan: "نشان" };
  const icons = {
    google_maps: "./assets/icons/nav/google.png",
    waze: "./assets/icons/nav/waze.png",
    snapp: "./assets/icons/nav/snapp.png",
    tapsi: "./assets/icons/nav/tapsi.jpeg",
    balad: "./assets/icons/nav/balad.png",
    neshan: "./assets/icons/nav/neshan.png"
  };
  const destination = hasCoordinates ? `${latitude},${longitude}` : String(locationData.address || "").trim();
  const encodedDestination = encodeURIComponent(destination);
  const linkMap = {};
  if (destination) {
    if (hasCoordinates) {
      linkMap.google_maps = `https://www.google.com/maps/dir/?api=1&destination=${encodedDestination}`;
      linkMap.waze = `https://waze.com/ul?ll=${encodedDestination}&navigate=yes`;
      linkMap.neshan = `https://nshn.ir/?lat=${latitude}&lng=${longitude}`;
      linkMap.balad = `https://balad.ir/?lat=${latitude}&lng=${longitude}`;
      linkMap.snapp = "https://snapp.ir/";
      linkMap.tapsi = "https://tapsi.ir/";
    } else {
      linkMap.google_maps = `https://www.google.com/maps/search/?api=1&query=${encodedDestination}`;
      linkMap.waze = `https://waze.com/ul?q=${encodedDestination}&navigate=yes`;
      linkMap.neshan = `https://neshan.org/maps/search/${encodedDestination}`;
      linkMap.balad = `https://balad.ir/search?q=${encodedDestination}`;
      linkMap.snapp = "https://snapp.ir/";
      linkMap.tapsi = "https://tapsi.ir/";
    }
  }
  const linkItems = Object.entries(linkMap)
    .filter(([key]) => navSettings[key] !== false)
    .map(([key, url]) => ({ key, label: labels[key], url, icon: icons[key], copyDestination: key === "snapp" || key === "tapsi" }));
  $("locationSheetLinks").replaceChildren();
  if (linkItems.length) {
    linkItems.forEach((item) => {
      const link = document.createElement("a");
      link.className = "location-sheet-link navigation-app";
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const icon = document.createElement("img");
      icon.className = "location-sheet-link-icon";
      icon.src = item.icon;
      icon.alt = "";
      icon.width = 30;
      icon.height = 30;
      const label = document.createElement("span");
      label.textContent = item.label;
      const arrow = document.createElement("span");
      arrow.className = "location-sheet-link-arrow";
      arrow.textContent = "↗";
      arrow.setAttribute("aria-hidden", "true");
      link.append(icon, label, arrow);
      if (item.copyDestination) link.addEventListener("click", () => {
        const copy = async () => {
          try { await navigator.clipboard.writeText(destination); }
          catch {
            const field = document.createElement("textarea"); field.value = destination; field.setAttribute("readonly", "");
            field.style.cssText = "position:fixed;opacity:0"; document.body.append(field); field.select();
            try { document.execCommand("copy"); } catch {} field.remove();
          }
          toast("آدرس یا مختصات مجموعه کپی شد؛ در سرویس تاکسی به‌عنوان مقصد وارد کنید.");
        };
        copy();
      });
      $("locationSheetLinks").append(link);
    });
  } else {
    const empty = document.createElement("p");
    empty.className = "location-sheet-empty";
    empty.textContent = "در حال حاضر مسیریابی برای این مجموعه فعال نیست.";
    $("locationSheetLinks").append(empty);
  }
}

function safeUrl(value) {
  try { const url = new URL(value); return url.protocol === "https:" ? url.href : ""; } catch { return ""; }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[char]));
}
let galleryImages = [];
let galleryIndex = 0;
let galleryTimer = null;
let galleryVisibilityHandler = null;
function renderGalleryCarousel(images) {
  galleryImages = images;
  galleryIndex = 0;
  const grid = $("galleryGrid");
  const dots = $("galleryDots");
  const section = $("gallerySection");
  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  const stopAutoplay = () => {
    if (galleryTimer) window.clearInterval(galleryTimer);
    galleryTimer = null;
  };
  const startAutoplay = () => {
    stopAutoplay();
    if (galleryImages.length > 1 && !reducedMotion && document.visibilityState === "visible" && !section.matches(":hover")) {
      galleryTimer = window.setInterval(() => show(galleryIndex + 1, 1), 4300);
    }
  };
  const show = (next, direction = 1) => {
    if (!galleryImages.length) return;
    const nextIndex = (next + galleryImages.length) % galleryImages.length;
    const shouldAnimate = grid.childElementCount > 0;
    galleryIndex = nextIndex;

    const image = document.createElement("img");
    const imageUrl = galleryImages[galleryIndex];
    image.className = "gallery-slide";
    image.src = imageUrl;
    image.alt = `نمونه‌کار شماره ${fa(galleryIndex + 1)} از مجموعه`;
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => {
      if (!grid.contains(image)) return;
      galleryImages = galleryImages.filter((url) => url !== imageUrl);
      if (!galleryImages.length) {
        stopAutoplay();
        section.hidden = true;
        grid.replaceChildren();
        dots.replaceChildren();
        return;
      }
      galleryIndex = galleryIndex % galleryImages.length;
      show(galleryIndex, direction);
      startAutoplay();
    }, { once: true });

    grid.dataset.direction = direction < 0 ? "prev" : "next";
    grid.replaceChildren(image);
    grid.classList.remove("is-changing");
    if (shouldAnimate && !reducedMotion) {
      void grid.offsetWidth;
      grid.classList.add("is-changing");
    }

    dots.innerHTML = galleryImages.map((_, i) =>
      `<button type="button" class="gallery-dot ${i === galleryIndex ? "is-active" : ""}" data-gallery-index="${i}" aria-label="تصویر ${fa(i + 1)}" aria-current="${i === galleryIndex ? "true" : "false"}"></button>`
    ).join("");
    dots.querySelectorAll("[data-gallery-index]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = Number(button.dataset.galleryIndex);
        const delta = target >= galleryIndex ? 1 : -1;
        show(target, delta);
        startAutoplay();
      });
    });
  };

  $("galleryPrev").onclick = () => { show(galleryIndex - 1, -1); startAutoplay(); };
  $("galleryNext").onclick = () => { show(galleryIndex + 1, 1); startAutoplay(); };
  section.onmouseenter = stopAutoplay;
  section.onmouseleave = startAutoplay;
  section.onfocusin = stopAutoplay;
  section.onfocusout = (event) => {
    if (!section.contains(event.relatedTarget)) startAutoplay();
  };

  let pointerStartX = null;
  grid.onpointerdown = (event) => { pointerStartX = event.clientX; };
  grid.onpointerup = (event) => {
    if (pointerStartX === null) return;
    const delta = event.clientX - pointerStartX;
    pointerStartX = null;
    if (Math.abs(delta) > 42) {
      const direction = delta < 0 ? 1 : -1;
      show(galleryIndex + direction, direction);
      startAutoplay();
    }
  };
  grid.onpointercancel = () => { pointerStartX = null; };

  if (galleryVisibilityHandler) document.removeEventListener("visibilitychange", galleryVisibilityHandler);
  galleryVisibilityHandler = () => document.visibilityState === "visible" ? startAutoplay() : stopAutoplay();
  document.addEventListener("visibilitychange", galleryVisibilityHandler);

  show(0, 1);
  startAutoplay();
}
function renderServices(services = []) {
  const grid = $("serviceGrid");
  if (!services.length) {
    grid.innerHTML = '<p class="inline-alert">در حال حاضر خدمتی برای رزرو فعال نیست.</p>';
    $("bookingUnavailable").hidden = false;
    $("bookingUnavailable").textContent = "رزرو آنلاین فعلاً در دسترس نیست.";
    return;
  }
  grid.innerHTML = services.map((service) => {
    const image = safeUrl(service.image_url);
    const media = image
      ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(service.title || "تصویر خدمت")}" loading="lazy" decoding="async"><span class="service-card-placeholder" aria-hidden="true" style="display:none">✂</span>`
      : '<span class="service-card-placeholder" aria-hidden="true">✂</span>';
    return `<button type="button" class="service-card" data-service-id="${escapeHtml(service.id)}" aria-pressed="false">
      <span class="service-card-media">${media}</span>
      <span class="service-card-content">
        <strong>${escapeHtml(service.title || "خدمت")}</strong>
        <span>${escapeHtml(service.description || (fa(service.duration_minutes || 0) + " دقیقه"))}</span>
      </span>
      <b>${money(service.price_toman)}</b>
    </button>`;
  }).join("");

  grid.querySelectorAll(".service-card-media").forEach((media) => {
    const image = media.querySelector("img");
    const placeholder = media.querySelector(".service-card-placeholder");
    if (!image || !placeholder) return;
    image.addEventListener("error", () => {
      image.style.display = "none";
      placeholder.style.display = "grid";
    }, { once: true });
  });

  grid.querySelectorAll("[data-service-id]").forEach((button) => {
    const selected = String(state.service?.id || "") === button.dataset.serviceId;
    button.setAttribute("aria-pressed", String(selected));
    button.classList.toggle("is-selected", selected);
    button.addEventListener("click", () => {
      state.service = services.find((s) => String(s.id) === button.dataset.serviceId) || null;
      state.date = null;
      state.time = null;
      clearReceipt(true);
      grid.querySelectorAll("button").forEach((b) => {
        b.setAttribute("aria-pressed", String(b === button));
        b.classList.toggle("is-selected", b === button);
      });
      clearTimeOptions();
      renderPayment();
      loadDates();
      updateSubmit();
      $("serviceError").textContent = "";
    });
  });
}
function renderPayment() {
  const service = state.service;
  if (!service) {
    $("paymentSection").hidden = true;
    return;
  }

  const enabled = (value) => value === true || value === 1 || value === "true";
  const disabled = (value) => value === false || value === 0 || value === "false";
  const deposit = Math.max(0, Number(service.deposit_toman || 0));
  const receiptEnabled = enabled(service.receipt_upload_enabled);
  const receiptRequired = receiptEnabled && enabled(service.receipt_required);
  const cardTransferEnabled = !disabled(service.card_transfer_enabled);
  const onlinePaymentEnabled = enabled(service.online_payment_enabled);
  const payment = state.catalog?.business?.payment || {};
  const hasBankDetails = Boolean(payment.card_number || payment.sheba);
  const paymentEnabled = cardTransferEnabled && (
    enabled(payment.enabled) ||
    (payment.enabled == null && hasBankDetails)
  );

  $("paymentSection").hidden = !(
    deposit > 0 || receiptEnabled || cardTransferEnabled || onlinePaymentEnabled
  );
  $("receiptError").textContent = "";
  $("servicePrice").textContent = money(service.price_toman);
  $("depositPrice").textContent = deposit > 0 ? money(deposit) : "بدون پیش‌پرداخت";

  $("paymentCard").hidden = !paymentEnabled || !hasBankDetails;
  $("transferBox").hidden = deposit <= 0;
  $("uploaderWrap").hidden = !receiptEnabled;
  $("uploadArea").hidden = !receiptEnabled || Boolean(state.receiptData);
  // Realtime catalog refreshes must never discard or hide a locally selected receipt.
  if (state.receiptData && state.receiptPreviewUrl) {
    const preview = $("receiptPreview");
    const image = $("previewImage");
    if (preview && image) {
      image.src = state.receiptPreviewUrl;
      preview.hidden = false;
      requestAnimationFrame(() => preview.classList.add("is-visible"));
    }
    $("uploadArea").hidden = true;
  }
  $("paymentInstructions").hidden = !paymentEnabled || !payment.instructions;
  $("paymentInstructions").textContent = paymentEnabled ? (payment.instructions || "") : "";

  if (paymentEnabled && hasBankDetails) {
    $("bankName").textContent = payment.bank_name || payment.card_label || "اطلاعات واریز";
    const bankLogo = $("bankLogo");
    const bankLogoUrl = safeUrl(payment.bank_logo_url);
    if (bankLogo) {
      bankLogo.hidden = !bankLogoUrl;
      bankLogo.onerror = () => { bankLogo.hidden = true; };
      if (bankLogoUrl) bankLogo.src = bankLogoUrl;
      else bankLogo.removeAttribute("src");
    }
    $("accountNumberLabel").textContent = payment.card_number ? "شماره کارت" : "شماره شبا";
    renderAnimatedCardNumber(payment.card_number
      ? en(payment.card_number).replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 ")
      : payment.sheba);
    $("cardHolder").textContent = payment.card_holder || payment.account_holder || "—";
    $("copyCard").textContent = payment.card_number ? "کپی شماره کارت" : "کپی شماره شبا";
  } else {
    $("bankLogo").hidden = true;
    renderAnimatedCardNumber("");
    $("cardHolder").textContent = "—";
  }

  $("rialAmount").textContent = deposit > 0
    ? money(deposit * 10).replace(" تومان", "")
    : "—";

  const uploadCopy = $("uploadArea")?.querySelector(".upload-copy");
  if (uploadCopy) {
    uploadCopy.innerHTML =
      `<strong>تصویر رسید پرداخت ${receiptRequired ? '<em>*</em>' : '(اختیاری)'}</strong><small>برای انتخاب تصویر رسید، این قسمت را لمس کنید</small><small>JPG، PNG یا WebP؛ حداکثر ۵ مگابایت</small>`;
  }
  if (onlinePaymentEnabled) {
    $("paymentInstructions").hidden = false;
    $("paymentInstructions").textContent =
      "پرداخت آنلاین برای این خدمت فعال شده؛ اتصال درگاه پرداخت باید در سمت مجموعه پیکربندی شود.";
  }
}
async function loadDates() {
  const grid = $("dateGrid");
  grid.innerHTML = "";
  state.calendar = [];
  const service = state.service;
  if (!service?.id) {
    state.date = null;
    clearTimeOptions();
    grid.innerHTML = '<p class="inline-alert">برای دیدن روزهای قابل رزرو، ابتدا یک خدمت انتخاب کنید.</p>';
    return;
  }
  const serviceId = String(service.id);
  const request = ++state.calendarRequest;
  const today = salonDate();
  const configuredDays = Number(state.catalog?.max_advance_days);
  const maxDays = Math.min(60, Math.max(1, Number.isFinite(configuredDays) && configuredDays > 0 ? configuredDays + 1 : 30));
  const query = new URLSearchParams({ service_id: serviceId, start_date: today, days: String(maxDays) });
  grid.innerHTML = '<div class="option-skeleton"></div><div class="option-skeleton"></div>';
  try {
    const result = await api(`/api/calendar?${query.toString()}`);
    if (request !== state.calendarRequest || String(state.service?.id || "") !== serviceId) return;
    state.calendar = Array.isArray(result.dates)
      ? result.dates.filter((day) => day && isValidIsoDate(day.date) && typeof day.is_available === "boolean")
      : [];
    if (state.date && !state.calendar.some((day) => day.date === state.date && day.is_available === true)) {
      state.date = null;
      clearTimeOptions("ظرفیت روز انتخاب‌شده تغییر کرده است", "لطفاً یک روز دارای ظرفیت انتخاب کنید.");
    }
    grid.innerHTML = "";
    if (!state.calendar.length) {
      state.date = null;
      clearTimeOptions("در حال حاضر روزی برای رزرو در دسترس نیست", "ساعات کاری و تعطیلات مجموعه را بررسی کنید.");
      grid.innerHTML = '<p class="inline-alert">در حال حاضر روزی برای رزرو در دسترس نیست.</p>';
      return;
    }
    state.calendar.forEach((day, index) => {
      const iso = day.date;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "date-card";
      button.dataset.date = iso;
      button.disabled = day.is_available !== true;
      button.classList.toggle("is-closed", day.is_available !== true);
      button.setAttribute("aria-pressed", String(iso === state.date));
      button.classList.toggle("is-selected", iso === state.date);
      const label = index === 0 ? "امروز" : index === 1 ? "فردا" :
        fa(new Intl.DateTimeFormat("fa-IR", { weekday: "short", timeZone: state.catalog?.business?.timezone || "Asia/Tehran" }).format(new Date(iso + "T12:00:00Z")));
      button.setAttribute("aria-label", `${formatDate(iso)}، ${day.is_available ? "دارای ساعت آزاد" : (day.reason || "غیرقابل رزرو")}`);
      button.innerHTML = `<span class="date-day">${label}</span><strong>${formatDate(iso)}</strong>`;
      if (day.is_available !== true) {
        const reason = document.createElement("small");
        reason.className = "date-reason";
        reason.textContent = day.reason || "تکمیل ظرفیت";
        button.append(reason);
      } else {
        button.addEventListener("click", () => {
          state.date = iso;
          state.time = null;
          grid.querySelectorAll("button").forEach((item) => {
            const selected = item === button;
            item.setAttribute("aria-pressed", String(selected));
            item.classList.toggle("is-selected", selected);
          });
          renderSlots();
        });
      }
      grid.append(button);
    });
    if (PREVIEW_MODE && !state.date) {
      const firstAvailable = state.calendar.find((day) => day.is_available === true);
      if (firstAvailable) {
        state.date = firstAvailable.date;
        const selectedButton = [...grid.querySelectorAll(".date-card")].find((button) => button.dataset.date === state.date);
        selectedButton?.classList.add("is-selected");
        selectedButton?.setAttribute("aria-pressed", "true");
        await renderSlots();
      }
    }
  } catch (error) {
    if (request !== state.calendarRequest || String(state.service?.id || "") !== serviceId) return;
    state.date = null;
    clearTimeOptions("دریافت روزهای قابل رزرو ناموفق بود", "اتصال را بررسی کنید و دوباره تلاش کنید.");
    grid.innerHTML = "";
    const alert = document.createElement("div");
    alert.className = "inline-alert";
    alert.textContent = "دریافت روزهای قابل رزرو ناموفق بود. اتصال را بررسی کنید و دوباره تلاش کنید.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "dark-pill";
    retry.textContent = "تلاش دوباره";
    retry.addEventListener("click", loadDates);
    alert.append(document.createElement("br"), retry);
    grid.append(alert);
    console.error("[BookingForm] Calendar request failed:", error);
    toast(error.message || "دریافت تقویم ناموفق بود.");
  }
}
async function renderSlots() {
  const grid = $("timeGrid");
  const service = state.service;
  const date = state.date;
  const request = ++state.slotsRequest;
  grid.hidden = true;
  $("emptyState").hidden = false;
  updateSubmit();
  $("selectedDateLabel").textContent = date ? formatDate(date) : "ابتدا خدمت و روز را انتخاب کنید";
  if (!service || !date) return;
  $("emptyState").hidden = true;
  $("slotsLoading").hidden = false;
  try {
    const result = await api(`/api/slots?service_id=${encodeURIComponent(service.id)}&date=${encodeURIComponent(date)}`);
    if (request !== state.slotsRequest || service !== state.service || date !== state.date) return;
    const slots = Array.isArray(result.slots)
      ? result.slots.filter((slot) => slot && typeof slot.starts_at === "string" &&
          Number.isFinite(Date.parse(slot.starts_at)) && typeof slot.is_available === "boolean")
      : [];
    grid.innerHTML = "";
    if (PREVIEW_MODE && !state.time) {
      state.time = slots.find((slot) => slot.is_available === true)?.starts_at || null;
    }
    const selectedStillAvailable = slots.some((slot) => slot.is_available && slot.starts_at === state.time);
    if (!selectedStillAvailable) state.time = null;
    if (!slots.length) {
      grid.innerHTML = `<p class="inline-alert">${result.holiday_title ? escapeHtml(result.holiday_title) : "برای این روز ساعت آزادی وجود ندارد."}</p>`;
      grid.hidden = false;
      updateSubmit();
      return;
    }
    slots.forEach((slot) => {
      const dateValue = new Date(slot.starts_at);
      const time = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit", timeZone: state.catalog?.business?.timezone || "Asia/Tehran" }).format(dateValue);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "time-card";
      button.disabled = !slot.is_available;
      button.setAttribute("aria-pressed", String(slot.is_available && slot.starts_at === state.time));
      if (slot.starts_at === state.time) button.classList.add("is-selected");
      const timeLabel = document.createElement("span");
      timeLabel.className = "slot-time";
      timeLabel.textContent = time;
      const serviceLabel = document.createElement("span");
      serviceLabel.className = "slot-service";
      serviceLabel.textContent = service.title || "نوبت";
      const priceLabel = document.createElement("span");
      priceLabel.className = "slot-price";
      priceLabel.textContent = slot.is_available ? "آزاد" : (slot.reason || "رزرو شده");
      button.append(timeLabel, serviceLabel, priceLabel);
      if (!slot.is_available && slot.reason === "گذشته") button.classList.add("is-past");
      if (slot.is_available) button.addEventListener("click", () => {
        state.time = slot.starts_at;
        grid.querySelectorAll("button").forEach((item) => {
          const selected = item === button;
          item.setAttribute("aria-pressed", String(selected));
          item.classList.toggle("is-selected", selected);
        });
        updateSubmit();
      });
      grid.append(button);
    });
    grid.hidden = false;
  } catch (error) {
    if (request !== state.slotsRequest) return;
    state.time = null;
    $("emptyState").hidden = false;
    $("emptyState").querySelector("strong").textContent = "دریافت ساعت‌ها ناموفق بود";
    $("emptyState").querySelector("p").textContent = error.message;
    toast(error.message);
  } finally {
    if (request === state.slotsRequest) $("slotsLoading").hidden = true;
  }
  updateSubmit();
}
function updateSubmit() {
  const deposit = Number(state.service?.deposit_toman || 0);
  const paymentReady = deposit <= 0 || state.catalog?.business?.payment?.enabled === true;
  $("submitButton").disabled=state.busy||!state.service||!state.date||!state.time||!state.config?.configured||(state.config?.turnstileEnabled!==false&&!state.turnstileToken)||!paymentReady;
}
function fileToBase64(file) {
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=reject;reader.readAsDataURL(file);});
}
function renderTurnstile() {
  if(!state.config?.turnstileSiteKey||!window.turnstile){$("bookingUnavailable").hidden=false;$("bookingUnavailable").textContent="تأیید امنیتی فرم هنوز پیکربندی نشده است.";return;}
  state.turnstileId=window.turnstile.render("#turnstileContainer",{
    sitekey:state.config.turnstileSiteKey,
    callback:(token)=>{state.turnstileToken=token;updateSubmit();},
    "expired-callback":()=>{state.turnstileToken="";updateSubmit();},
    "error-callback":()=>{state.turnstileToken="";updateSubmit();},
    theme:"light",
  });
}
async function submitBooking(event) {
  event.preventDefault();
  if(state.busy||!state.service||!state.time) return;
  if($("website").value) return;
  const name=$("fullName").value.trim(),phone=en($("phone").value).replace(/\s/g,"");
  if(name.length<2){$("nameError").textContent="نام معتبر وارد کنید.";return;}
  if(phone.replace(/\D/g,"").length<10){$("phoneError").textContent="شماره موبایل معتبر وارد کنید.";return;}
  const deposit=Number(state.service.deposit_toman||0);
  if(state.service.receipt_upload_enabled===true&&state.service.receipt_required===true&&!state.receiptData){$("receiptError").textContent="برای ثبت این خدمت، تصویر رسید پرداخت الزامی است.";return;}
  if(state.config?.turnstileEnabled!==false&&!state.turnstileToken){toast("ابتدا تأیید امنیتی را انجام دهید.");return;}
  state.busy=true;$("submitButton").classList.add("is-loading");updateSubmit();
  try {
    const payload={service_id:String(state.service.id),starts_at:state.time,name,phone,note:""};
    if(state.config?.turnstileEnabled!==false)payload.turnstile_token=state.turnstileToken;
    if(state.receiptData){payload.receipt_image_base64=state.receiptData;payload.receipt_mime_type=state.receipt.type;}
    const result=await api("/api/book",{method:"POST",body:JSON.stringify(payload)});
    const reference=result.appointment?.reference||result.appointment?.reference_code||"";
    $("successState").hidden=false;playSuccessAnimation();$("successMessage").textContent=(result.requires_receipt_review?"رسید شما دریافت شد و پس از بررسی، وضعیت نوبت به‌روزرسانی می‌شود.":"نوبت شما با موفقیت رزرو شد.")+" کد پیگیری: "+reference;
    $("bookingCode").textContent=reference;
    const appointmentDate = state.time ? state.time.slice(0,10) : state.date;
    $("successAppointmentDate").textContent = appointmentDate ? "تاریخ نوبت: " + formatDate(appointmentDate) : "";
    state.receiptReference=reference;state.receiptPhone=phone;state.receiptStatus=result.receipt?.status||null;
    $("successReceiptUpload").hidden=state.service.receipt_upload_enabled!==true;
    $("deleteUploadedReceipt").hidden=!state.receiptStatus;
    $("afterReceiptStatus").textContent=state.receiptStatus?"رسید در انتظار بررسی است.":"اگر پرداخت انجام داده‌اید، رسید را همین‌جا ارسال کنید.";
    $("bookingForm").querySelectorAll(".form-section,.payment-section,.submit-button,.footer-note").forEach((el)=>el.hidden=true);
    $("successState").scrollIntoView({behavior:"smooth",block:"center"});
    toast("نوبت با موفقیت ثبت شد.");
  } catch(error) {
    toast(error.message==="slot_conflict"?"این ساعت همین حالا رزرو شده؛ ساعت دیگری انتخاب کنید.":error.message);
    state.time=null;renderSlots();
  } finally {
    state.busy=false;$("submitButton").classList.remove("is-loading");
    if(state.turnstileId!==null&&window.turnstile){window.turnstile.reset(state.turnstileId);state.turnstileToken="";}
    updateSubmit();
  }
}
async function uploadPostBookingReceipt() {
  const file=$('afterBookingReceiptInput').files?.[0];
  if(!file){toast('ابتدا تصویر رسید را انتخاب کنید.');return;}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){$('afterReceiptStatus').textContent='فقط JPG، PNG یا WebP تا ۵ مگابایت مجاز است.';return;}
  const button=$('afterBookingReceiptUpload');button.disabled=true;
  try{
    const receipt_image_base64=await fileToBase64(file);
    const result=await api('/api/receipt-upload',{method:'POST',body:JSON.stringify({reference:state.receiptReference,phone:state.receiptPhone,receipt_image_base64,receipt_mime_type:file.type})});
    state.receiptStatus=result.receipt_status||'pending';
    $('afterReceiptStatus').textContent='رسید با موفقیت ارسال شد و در انتظار بررسی مدیر است.';
    $('deleteUploadedReceipt').hidden=false;$('afterBookingReceiptInput').value='';
    if(!$('trackingResult').hidden&&$('trackingCode').value.trim())$('trackingForm').requestSubmit();
    toast('رسید با موفقیت ارسال شد.');
  }catch(error){$('afterReceiptStatus').textContent=error.message==='receipt_owner_verification_failed'?'کد پیگیری و شماره موبایل با هم مطابقت ندارند.':'ارسال رسید انجام نشد؛ دوباره تلاش کنید.';}
  finally{button.disabled=false;}
}
async function deletePostBookingReceipt() {
  if(!state.receiptReference||!state.receiptPhone)return;
  const button=$('deleteUploadedReceipt');button.disabled=true;
  try{
    await api('/api/receipt-delete',{method:'POST',body:JSON.stringify({reference:state.receiptReference,phone:state.receiptPhone})});
    state.receiptStatus=null;$('deleteUploadedReceipt').hidden=true;
    $('afterReceiptStatus').textContent='رسید حذف شد؛ می‌توانید تصویر جدید ارسال کنید.';
    if(!$('trackingResult').hidden&&$('trackingCode').value.trim())$('trackingForm').requestSubmit();
    toast('رسید حذف شد.');
  }catch(error){$('afterReceiptStatus').textContent='حذف رسید انجام نشد؛ ممکن است رسید قبلاً تأیید شده باشد.';}
  finally{button.disabled=false;}
}
async function submitTracking(event) {
  event.preventDefault();const reference=en($("trackingCode").value.trim()).replace(/\s/g,"").toUpperCase();
  try {
    const result=await api("/api/lookup",{method:"POST",body:JSON.stringify({reference,turnstile_token:state.turnstileToken})});
    const item=result.appointments?.[0];if(!item)throw new Error("booking_not_found");
    $("trackingResult").hidden=false;
    const receiptLabels={pending:"رسید در انتظار بررسی",approved:"رسید تأیید شده",rejected:"رسید رد شده"};
    const receiptInfo=item.receipt_status?(`<div class="receipt-status-line"><strong>${escapeHtml(receiptLabels[item.receipt_status]||item.receipt_status)}</strong>${item.receipt_status==="rejected"&&item.receipt_rejection_reason?`<p>علت رد: ${escapeHtml(item.receipt_rejection_reason)}</p>`:""}</div>`):"";
    $("trackingResult").innerHTML=`<strong>وضعیت نوبت: ${escapeHtml(item.status==="confirmed"?"تأیید شده":item.status==="pending"?"در انتظار بررسی":item.status)}</strong><span>${escapeHtml(item.service_title||"")}</span><br><span>${escapeHtml(formatDate(item.starts_at.slice(0,10)))} — ${escapeHtml(new Intl.DateTimeFormat("fa-IR",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Tehran"}).format(new Date(item.starts_at)))}</span>${receiptInfo}`;
  } catch(error){$("trackingResult").hidden=false;$("trackingResult").textContent="نوبتی با این کد پیدا نشد یا کد معتبر نیست.";}
  finally{if(state.turnstileId!==null&&window.turnstile){window.turnstile.reset(state.turnstileId);state.turnstileToken="";}updateSubmit();}
}
async function applyTurnstileSetting(enabled) {
  state.config.turnstileEnabled = enabled !== false;
  const container = $("turnstileContainer");
  if (!state.config.turnstileEnabled) {
    if (state.turnstileId !== null && window.turnstile) {
      try { window.turnstile.remove(state.turnstileId); } catch (_) {}
    }
    state.turnstileId = null;
    state.turnstileToken = "";
    if (container) { container.innerHTML = ""; container.hidden = true; }
    updateSubmit();
    return;
  }
  if (container) container.hidden = false;
  if (state.turnstileId !== null) { updateSubmit(); return; }
  if (!window.turnstile) {
    if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')) {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true; script.defer = true; document.head.append(script);
    }
    if (!await waitForTurnstile()) {
      $("bookingUnavailable").hidden = false;
      $("bookingUnavailable").textContent = "بارگذاری تأیید امنیتی انجام نشد؛ صفحه را تازه‌سازی کنید.";
      updateSubmit();
      return;
    }
  }
  renderTurnstile();
}
async function refreshCatalog() {
  const selectedId = state.service?.id ? String(state.service.id) : null;
  try {
    const catalog = await api("/api/catalog");
    state.catalog = catalog;
    if (catalog.security && typeof catalog.security.turnstile_enabled === 'boolean') {
      await applyTurnstileSetting(catalog.security.turnstile_enabled);
    }
    renderBrand(catalog.business || {});
    renderServices(catalog.services || []);
    if (selectedId) {
      const updated = (catalog.services || []).find((item) => String(item.id) === selectedId);
      if (updated) {
        state.service = updated;
        if (updated.receipt_upload_enabled !== true && updated.receipt_upload_enabled !== 1 && updated.receipt_upload_enabled !== "true") clearReceipt(true);
        renderPayment();
      } else {
        state.service = null;
        state.date = null;
        state.time = null;
        clearReceipt(true);
        $("dateGrid").innerHTML = "";
        $("timeGrid").hidden = true;
        updateSubmit();
      }
    }
  } catch (error) {
    toast("به‌روزرسانی اطلاعات آرایشگاه ناموفق بود.");
  }
}
async function waitForTurnstile(timeoutMs = 15000) {
  const started = Date.now();
  while (!window.turnstile && Date.now() - started < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return Boolean(window.turnstile);
}
async function refreshAvailability() {
  if (state.service) await loadDates();
  if (state.service && state.date) await renderSlots();
}
function startRealtimeFallback() {
  if (state.realtimeFallbackTimer || state.realtimeConnected) return;
  state.realtimeFallbackTimer = setInterval(async () => {
    if (document.visibilityState !== "visible" || state.realtimeConnected) return;
    await refreshCatalog();
    await refreshAvailability();
  }, 15000);
}
function stopRealtimeFallback() {
  if (state.realtimeFallbackTimer) clearInterval(state.realtimeFallbackTimer);
  state.realtimeFallbackTimer = null;
}
async function startLiveRefresh() {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      refreshCatalog().then(refreshAvailability);
    }
  });
  window.addEventListener("focus", () => {
    refreshCatalog().then(refreshAvailability);
  });

  try {
    // Public channel broadcasts only table names/operations, never customer data.
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.57.4?bundle");
    state.realtimeClient = createClient(state.config.supabaseUrl, state.config.publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 5 } },
    });
    state.realtimeChannel = state.realtimeClient
      .channel("public-booking:updates", { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "data_changed" }, ({ payload }) => {
        const table = String(payload?.table || "");
        if (["businesses", "business_settings", "services", "employees"].includes(table)) {
          refreshCatalog().then(() => refreshAvailability());
        } else if (["appointments", "appointment_services", "employee_working_hours", "business_holidays", "appointment_receipts"].includes(table)) {
          refreshAvailability();
          if (table === "appointment_receipts" && !$("trackingResult").hidden && $("trackingCode").value.trim()) {
            $("trackingForm").requestSubmit();
          }
        }
      })
      .subscribe((status) => {
        const connected = status === "SUBSCRIBED";
        state.realtimeConnected = connected;
        if (connected) {
          stopRealtimeFallback();
          refreshCatalog();
          refreshAvailability();
        } else {
          startRealtimeFallback();
        }
      });
  } catch (error) {
    console.warn("[BookingForm] Supabase Realtime unavailable; using safe polling fallback.", error);
    startRealtimeFallback();
  }
}
function playSuccessAnimation() {
  const container = $("successAnimation");
  if (!container) return;
  if (window.lottie?.loadAnimation) {
    window.lottie.loadAnimation({
      container,
      renderer: "svg",
      loop: false,
      autoplay: true,
      path: "/assets/animations/request_accepted_green.json",
    });
  } else {
    container.classList.add("success-animation-fallback");
    container.textContent = "✓";
  }
}
function openLocationSheet() {
  const backdrop = $("locationSheetBackdrop");
  if (!backdrop || !backdrop.hidden) return;
  backdrop.hidden = false;
  document.body.classList.add("location-sheet-open");
  requestAnimationFrame(() => backdrop.classList.add("is-open"));
  $("locationClose").focus();
}
function closeLocationSheet() {
  const backdrop = $("locationSheetBackdrop");
  if (!backdrop || backdrop.hidden) return;
  backdrop.classList.remove("is-open");
  document.body.classList.remove("location-sheet-open");
  window.setTimeout(() => { backdrop.hidden = true; $("locationSectionOpen")?.focus(); }, 260);
}
async function init() {
  
  $("locationSectionOpen")?.addEventListener("click", openLocationSheet);
  $("locationClose")?.addEventListener("click", closeLocationSheet);
  $("locationSheetBackdrop")?.addEventListener("click", (event) => {
    if (event.target === $("locationSheetBackdrop")) closeLocationSheet();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeLocationSheet();
  });
  $("bookingForm").addEventListener("submit", PREVIEW_MODE ? (event) => { event.preventDefault(); toast("این نسخه فقط پیش‌نمایش است؛ رزروی ثبت نمی‌شود."); } : submitBooking);
  $("trackingForm").addEventListener("submit", submitTracking);
  $("afterBookingReceiptUpload")?.addEventListener("click",uploadPostBookingReceipt);
  $("deleteUploadedReceipt")?.addEventListener("click",deletePostBookingReceipt);
  $("copyBookingCode")?.addEventListener("click", async () => {
    const code = $("bookingCode").textContent.trim();
    if (!code) return;
    try { await navigator.clipboard.writeText(code); toast("کد پیگیری کپی شد."); }
    catch { toast("کپی کد در این مرورگر در دسترس نیست."); }
  });
  $("receiptInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      $("receiptError").textContent = "فقط تصویر JPG، PNG یا WebP تا ۵ مگابایت مجاز است.";
      event.target.value = "";
      return;
    }
    try {
      const encoded = await fileToBase64(file);
      if (state.receiptPreviewUrl) URL.revokeObjectURL(state.receiptPreviewUrl);
      state.receipt = file;
      state.receiptData = encoded;
      state.receiptPreviewUrl = URL.createObjectURL(file);
      $("previewImage").src = state.receiptPreviewUrl;
      $("fileName").textContent = file.name;
      $("fileMeta").textContent = fa(Math.ceil(file.size / 1024)) + " کیلوبایت";
      const preview = $("receiptPreview");
      preview.classList.remove("is-visible");
      preview.hidden = false;
      $("uploadArea").hidden = true;
      $("receiptError").textContent = "";
      requestAnimationFrame(() => preview.classList.add("is-visible"));
    } catch (error) {
      console.warn("[Receipt] Could not read selected image", error);
      $("receiptError").textContent = "خواندن تصویر رسید انجام نشد؛ دوباره تصویر را انتخاب کنید.";
      event.target.value = "";
    }
  });
  $("removeReceipt").addEventListener("click", clearReceipt);
  $("copyCard").addEventListener("click", async () => {
    try {
      const raw = en($("cardNumber").dataset.rawValue || "");
      const value = $("accountNumberLabel").textContent.includes("کارت")
        ? raw.replace(/\D/g, "")
        : raw.replace(/\s/g, "");
      await navigator.clipboard.writeText(value);
      toast($("accountNumberLabel").textContent + " کپی شد.");
    } catch {
      toast("کپی در این مرورگر در دسترس نیست.");
    }
  });
  $("copyAmount").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(en($("rialAmount").textContent));toast("مبلغ کپی شد.");}catch{toast("کپی در این مرورگر در دسترس نیست.");}});
  try {
    state.config=await api("/api/config");
    if(!state.config.configured)throw new Error("فرم روی هاست یا اتصال Supabase به‌درستی پیکربندی نشده است.");
    const catalog=await api("/api/catalog");state.catalog=catalog;renderBrand(catalog.business||{});renderServices(catalog.services||[]);
    if (PREVIEW_MODE) {
      document.documentElement.dataset.preview = "true";
      $("trackingDemoNote").hidden = false;
      $("bookingUnavailable").hidden = false;
      $("bookingUnavailable").textContent = "حالت پیش‌نمایش فعال است؛ تصاویر، اطلاعات، روزها و ساعت‌ها ساختگی هستند و هیچ رزروی ثبت نمی‌شود.";
      $("submitButton").disabled = true;
      state.service = (catalog.services || []).find((item) => item.id === "preview-cut") || (catalog.services || [])[0] || null;
      if (state.service) {
        renderServices(catalog.services || []);
        renderPayment();
        await loadDates();
      }
    } else {
      if(state.config.turnstileEnabled!==false){
        const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.defer=true;document.head.append(script);
        if(await waitForTurnstile())renderTurnstile();else{$("bookingUnavailable").hidden=false;$("bookingUnavailable").textContent="بارگذاری تأیید امنیتی انجام نشد؛ صفحه را تازه‌سازی کنید.";}
      } else { $("turnstileContainer").hidden=true; }
      await startLiveRefresh();
    }
  } catch(error) {
    $("bookingUnavailable").hidden=false;$("bookingUnavailable").textContent=error.message;
    $("serviceGrid").innerHTML="";
  }
}
init();
