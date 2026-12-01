/* ==========================================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================================== */

(function () {
  "use strict";

  /* ---------- Config ---------- */
  var APPS_SCRIPT_URL =
    "https://script.google.com/macros/s/AKfycbyenFlQ5S0Luvxx2hmw2n97-Ki3on6wTQ6INe-Z6owSwb-XIX-v4RPDLUN0MxFqhnc3MQ/exec";

  var SHEET_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vRcDdsZ64SOSKZ3phuI-X_c6Fz7k3Fba_7CN1L2uvlp8i5dnIQUp0BQXc549pVtubO2jIXJ0vMru-vC/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  /* ---------- Helpers ---------- */
  function $(selector) {
    return document.querySelector(selector);
  }

  function getParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function formatPrice(n) {
    return Number(n).toLocaleString("th-TH");
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ======================================================================
     1) product.html — แสดงสินค้า + กรองตาม mood
     ====================================================================== */
  function initProductPage() {
    var filterBar = $("#filter-bar");
    var list = $("#product-list");
    if (!filterBar || !list) return;

    filterBar.classList.add("mood-tabs");
    list.classList.add("product-grid");

    var products = [];
    var currentMood = "all";

    function validMood(m) {
      return MOODS.some(function (x) {
        return x.key === m;
      });
    }

    function buildOrderUrl(p) {
      var itemName = p.size ? p.name + " " + p.size : p.name;
      return (
        "order.html?item=" +
        encodeURIComponent(itemName) +
        "&price=" +
        encodeURIComponent(p.price)
      );
    }

    function buildCard(p) {
      var card = el("article", "card mood-" + p.mood);

      var media = el("div", "card__media");
      var img = el("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      media.appendChild(img);

      var body = el("div", "card__body");

      var meta = el("div", "card__meta");
      meta.appendChild(el("span", "mood-dot"));
      meta.appendChild(
        el("span", "", p.mood.charAt(0).toUpperCase() + p.mood.slice(1))
      );

      var title = el("h3", "card__title", p.name);
      body.appendChild(meta);
      body.appendChild(title);

      if (p.size) {
        body.appendChild(el("p", "card__desc", "ขนาด " + p.size));
      }

      var footer = el("div", "card__footer");
      var price = el("span", "price", formatPrice(p.price));
      price.appendChild(el("small", "", "บาท"));

      var buy = el("a", "btn btn--gold", "สั่งซื้อ");
      buy.href = buildOrderUrl(p);

      footer.appendChild(price);
      footer.appendChild(buy);

      card.appendChild(media);
      card.appendChild(body);
      card.appendChild(footer);
      return card;
    }

    function render() {
      list.innerHTML = "";
      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (!shown.length) {
        list.appendChild(el("p", "", "ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) {
        list.appendChild(buildCard(p));
      });
    }

    function updateTabs() {
      filterBar.querySelectorAll(".mood-tab").forEach(function (btn) {
        var active = btn.dataset.mood === currentMood;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
    }

    function setMood(mood, updateUrl) {
      currentMood = validMood(mood) ? mood : "all";
      updateTabs();
      render();

      if (updateUrl && window.history && history.replaceState) {
        var url = new URL(window.location.href);
        if (currentMood === "all") url.searchParams.delete("mood");
        else url.searchParams.set("mood", currentMood);
        history.replaceState(null, "", url);
      }
    }

    function buildFilterBar() {
      filterBar.innerHTML = "";
      filterBar.setAttribute("role", "tablist");
      MOODS.forEach(function (m) {
        var btn = el("button", "mood-tab", m.label);
        btn.type = "button";
        btn.dataset.mood = m.key;
        btn.setAttribute("role", "tab");
        btn.addEventListener("click", function () {
          setMood(m.key, true);
        });
        filterBar.appendChild(btn);
      });
    }

    buildFilterBar();

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        setMood((getParam("mood") || "all").toLowerCase(), false);
      })
      .catch(function (error) {
        console.error(error);
        list.innerHTML = "";
        list.appendChild(
          el("p", "", "ไม่สามารถโหลดรายการสินค้าได้ กรุณารีเฟรชหน้าอีกครั้ง")
        );
      });
  }

  /* ======================================================================
     2) order.html — เติมฟอร์มจาก URL + ส่งออเดอร์
     ====================================================================== */
  function initOrderPage() {
    var form = $("#orderForm");
    if (!form) return;

    var itemsInput = $("#items");
    var totalInput = $("#total");

    // เติมชื่อสินค้า และ ราคา ทันทีที่โหลดหน้า
    var item = getParam("item");
    var price = getParam("price");

    if (item !== null && itemsInput) {
      itemsInput.value = item;
    }
    if (price !== null && totalInput) {
      totalInput.value = price;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      var payload = {
        customerName: $("#customerName").value.trim(),
        contact: $("#contact").value.trim(),
        items: $("#items").value.trim(),
        total: $("#total").value.trim(),
        note: $("#note") ? $("#note").value.trim() : ""
      };

      fetch(APPS_SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(() => {
          window.location.href = "thankyou.html";
        })
        .catch((error) => {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ======================================================================
     3) admin.html — ตารางออเดอร์จาก Google Sheet (CSV)
     ====================================================================== */

  // Parse CSV เอง: รองรับ "..." , "" (escape), ขึ้นบรรทัดใหม่ในช่อง, CRLF
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // ตัด BOM

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    // แถวสุดท้ายที่ไม่มี newline ปิดท้าย
    if (field !== "" || row.length) {
      row.push(field);
      rows.push(row);
    }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (c) {
        return c.trim() !== "";
      });
    });
  }

  function initAdminPage() {
    var tbody = $("#ordersTable tbody");
    if (!tbody) return;

    var COLS = 6; // วันเวลา, ชื่อ, เบอร์/Line, รายการ, ยอดรวม, หมายเหตุ

    function message(text) {
      tbody.innerHTML = "";
      var tr = el("tr");
      var td = el("td", "", text);
      td.colSpan = COLS;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    message("กำลังโหลดข้อมูล...");

    fetch(SHEET_CSV_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);

        // แถวแรกคือหัวคอลัมน์ ข้ามไป
        var data = rows.slice(1);

        if (!data.length) {
          message("ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        // ชีตเพิ่มแถวใหม่ต่อท้ายเสมอ → กลับลำดับให้ล่าสุดขึ้นก่อน
        data.reverse();

        tbody.innerHTML = "";
        data.forEach(function (r) {
          var tr = el("tr");
          for (var c = 0; c < COLS; c++) {
            var value = r[c] !== undefined ? r[c] : "";
            if (c === 4 && value !== "" && !isNaN(Number(value))) {
              value = formatPrice(value);
            }
            tr.appendChild(el("td", "", value)); // textContent ปลอดภัยจาก XSS
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (error) {
        console.error(error);
        message("ไม่สามารถโหลดข้อมูลได้ กรุณารีเฟรชหน้าอีกครั้ง");
      });
  }

  /* ---------- Boot ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    initProductPage();
    initOrderPage();
    initAdminPage();
  });
})();
