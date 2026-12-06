
const homeScreen = document.getElementById("homeScreen");
const phoneScreen = document.getElementById("phoneScreen");
const successScreen = document.getElementById("successScreen");

const yesBtn = document.getElementById("yesBtn");
const noBtn = document.getElementById("noBtn");
const noModal = document.getElementById("noModal");
const closeModal = document.getElementById("closeModal");

const contactForm = document.getElementById("contactForm");
const phoneInput = document.getElementById("phoneInput");
const consentCheck = document.getElementById("consentCheck");
const submitBtn = document.getElementById("submitBtn");
const errorMessage = document.getElementById("errorMessage");
const backBtn = document.getElementById("backBtn");

// تبدیل اعداد فارسی و عربی به انگلیسی
function convertDigits(value) {
  return value
    .replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));
}

// تغییر صفحه
function showScreen(screen) {
  document.querySelectorAll(".screen").forEach(item => {
    item.classList.remove("active");
  });

  screen.classList.add("active");
}

// دکمه بله
yesBtn.addEventListener("click", () => {
  showScreen(phoneScreen);
});

// دکمه نه
noBtn.addEventListener("click", () => {
  noModal.classList.add("show");
});

// بستن پنجره
closeModal.addEventListener("click", () => {
  noModal.classList.remove("show");
});

// بستن پنجره با کلیک بیرون
noModal.addEventListener("click", event => {
  if (event.target === noModal) {
    noModal.classList.remove("show");
  }
});

// برگشت به صفحه اول
backBtn.addEventListener("click", () => {
  showScreen(homeScreen);
  errorMessage.textContent = "";
});

// ارسال فرم
contactForm.addEventListener("submit", async event => {
  event.preventDefault();

  errorMessage.textContent = "";

  const phone = convertDigits(phoneInput.value).replace(/\s/g, "");

  if (!/^09\d{9}$/.test(phone)) {
    errorMessage.textContent = "لطفاً یک شماره موبایل معتبر وارد کن.";
    return;
  }

  if (!consentCheck.checked) {
    errorMessage.textContent = "لطفاً رضایت خودت را تأیید کن.";
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "در حال ارسال... 💌";

  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        phone,
        consent: true
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "ثبت اطلاعات انجام نشد.");
    }

    showScreen(successScreen);
    contactForm.reset();

  } catch (error) {
    errorMessage.textContent =
      error.message || "مشکلی پیش آمد. دوباره تلاش کن.";

  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "بفرست برام 💗";
  }
});
