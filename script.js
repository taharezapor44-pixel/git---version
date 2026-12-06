// انتخاب عناصر صفحه

const yesBtn = document.getElementById("yesBtn");
const noBtn = document.getElementById("noBtn");

const noModal = document.getElementById("noModal");
const closeModal = document.getElementById("closeModal");

const homeScreen = document.getElementById("homeScreen");
const phoneScreen = document.getElementById("phoneScreen");
const successScreen = document.getElementById("successScreen");

const phoneForm = document.getElementById("phoneForm");
const phoneInput = document.getElementById("phoneInput");
const consentCheck = document.getElementById("consentCheck");

// نمایش صفحه موردنظر

function showScreen(screen) {
  homeScreen.classList.remove("active");
  phoneScreen.classList.remove("active");
  successScreen.classList.remove("active");

  screen.classList.add("active");
}

// دکمه بله

yesBtn.addEventListener("click", function () {
  showScreen(phoneScreen);
});

// دکمه خیر

noBtn.addEventListener("click", function () {
  noModal.classList.add("show");
});

// بستن پنجره خیر

closeModal.addEventListener("click", function () {
  noModal.classList.remove("show");
});

// بستن پنجره با کلیک بیرون آن

noModal.addEventListener("click", function (event) {
  if (event.target === noModal) {
    noModal.classList.remove("show");
  }
});

// تبدیل اعداد فارسی و عربی به انگلیسی

function normalizeDigits(value) {
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  const arabic = "٠١٢٣٤٥٦٧٨٩";

  return value.replace(/[۰-۹٠-٩]/g, function (digit) {
    let index = persian.indexOf(digit);

    if (index === -1) {
      index = arabic.indexOf(digit);
    }

    return String(index);
  });
}

// ارسال شماره

phoneForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const phone = normalizeDigits(phoneInput.value).replace(/\s/g, "");

  // بررسی شماره

  if (!/^\+?[0-9]{8,15}$/.test(phone)) {
    alert("لطفاً شماره تلفن معتبر وارد کن.");

    return;
  }

  // بررسی رضایت

  if (!consentCheck.checked) {
    alert("برای ارسال شماره باید رضایت خودت رو تأیید کنی.");

    return;
  }

  const submitBtn = phoneForm.querySelector("button");

  submitBtn.disabled = true;
  submitBtn.textContent = "در حال ارسال... 💗";

  try {
    const response = await fetch("/api/contact", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        phone: phone,
        consent: true,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "ارسال انجام نشد.");
    }

    // فقط بعد از تأیید سرور صفحه موفقیت نمایش داده می‌شود

    showScreen(successScreen);
  } catch (error) {
    alert(error.message || "ارتباط با سرور برقرار نشد.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "بفرست برام 💌";
  }
});
