// ---------- Common helpers ----------
var DEFAULT_CATS = [
  { name: "Venue and Decoration", percent: 25 },
  { name: "Catering and Food", percent: 30 },
  { name: "Clothes and Jewellery", percent: 15 },
  { name: "Photography and Video", percent: 7 },
  { name: "Music and Entertainment", percent: 5 },
  { name: "Invitations and Gifts", percent: 4 },
  { name: "Transport and Stay", percent: 4 },
  { name: "Miscellaneous", percent: 10 }
];

function rupees(n) {
  return "₹ " + Number(n).toLocaleString("en-IN");
}

function getTotal() {
  return Number(localStorage.getItem("wb_total")) || 0;
}

function getSaved(key, fallback) {
  try {
    var value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function getExpenses() {
  return getSaved("wb_expenses", []);
}

function saveExpenses(list) {
  localStorage.setItem("wb_expenses", JSON.stringify(list));
}

function spentOn(name) {
  var sum = 0;
  getExpenses().forEach(function (e) {
    if (e.category === name) {
      sum += e.amount;
    }
  });
  return sum;
}

function totalSpent() {
  var sum = 0;
  getExpenses().forEach(function (e) {
    sum += e.amount;
  });
  return sum;
}

// Get categories: saved ones first, otherwise read the XML file
function loadCategories(callback) {
  var saved = getSaved("wb_alloc", null);
  if (saved) {
    callback(saved);
    return;
  }
  fetch("categories.xml")
    .then(function (res) {
      return res.text();
    })
    .then(function (text) {
      var xml = new DOMParser().parseFromString(text, "application/xml");
      if (xml.getElementsByTagName("parsererror").length > 0) {
        throw new Error("XML is not well-formed");
      }
      var nodes = xml.getElementsByTagName("category");
      var list = [];
      for (var i = 0; i < nodes.length; i++) {
        list.push({
          name: nodes[i].getElementsByTagName("name")[0].textContent,
          percent: Number(nodes[i].getElementsByTagName("percent")[0].textContent)
        });
      }
      callback(list);
    })
    .catch(function () {
      callback(DEFAULT_CATS);
    });
}

function showMessage(id, text, type) {
  var box = document.getElementById(id);
  box.textContent = text;
  box.className = "message " + type;
}

// ---------- Home page ----------
function initHome() {
  var totalCell = document.getElementById("hTotal");
  if (!totalCell) return;
  var total = getTotal();
  var spent = totalSpent();
  document.getElementById("hSpent").textContent = rupees(spent);
  if (total > 0) {
    totalCell.textContent = rupees(total);
    document.getElementById("hLeft").textContent = rupees(total - spent);
  }
}

// ---------- Set Budget page ----------
function initBudget() {
  var form = document.getElementById("budgetForm");
  if (!form) return;

  var totalInput = document.getElementById("totalBudget");
  var body = document.getElementById("allocBody");
  var sumCell = document.getElementById("percentSum");
  var amtCell = document.getElementById("amountSum");

  totalInput.value = getTotal() || "";

  loadCategories(function (cats) {
    body.innerHTML = "";
    cats.forEach(function (c) {
      var row = document.createElement("tr");
      row.innerHTML =
        "<td>" + c.name + "</td>" +
        '<td><input type="number" class="pct" min="0" max="100" value="' + c.percent + '"></td>' +
        '<td class="amt">₹ 0</td>';
      body.appendChild(row);
    });
    update();
  });

  function update() {
    var total = Number(totalInput.value) || 0;
    var percentSum = 0;
    var amountSum = 0;
    var rows = body.getElementsByTagName("tr");
    for (var i = 0; i < rows.length; i++) {
      var p = Number(rows[i].querySelector(".pct").value) || 0;
      var amount = Math.round(total * p / 100);
      rows[i].querySelector(".amt").textContent = rupees(amount);
      percentSum += p;
      amountSum += amount;
    }
    sumCell.textContent = percentSum + " %";
    sumCell.className = percentSum === 100 ? "ok" : "bad";
    amtCell.textContent = rupees(amountSum);
  }

  form.addEventListener("input", update);

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var total = Number(totalInput.value);
    if (!total || total <= 0) {
      showMessage("budgetMsg", "Please enter a total budget greater than 0.", "error");
      return;
    }
    var rows = body.getElementsByTagName("tr");
    var list = [];
    var sum = 0;
    for (var i = 0; i < rows.length; i++) {
      var p = Number(rows[i].querySelector(".pct").value);
      if (isNaN(p) || p < 0 || p > 100) {
        showMessage("budgetMsg", "Each percent must be between 0 and 100.", "error");
        return;
      }
      sum += p;
      list.push({ name: rows[i].cells[0].textContent, percent: p });
    }
    if (sum !== 100) {
      showMessage("budgetMsg", "Total percent is " + sum + ". It must be exactly 100.", "error");
      return;
    }
    localStorage.setItem("wb_total", total);
    localStorage.setItem("wb_alloc", JSON.stringify(list));
    showMessage("budgetMsg", "Budget saved. Now you can add expenses.", "success");
  });

  document.getElementById("resetAlloc").addEventListener("click", function () {
    localStorage.removeItem("wb_alloc");
    location.reload();
  });
}

// ---------- Expenses page ----------
function initExpenses() {
  var form = document.getElementById("expenseForm");
  if (!form) return;

  var select = document.getElementById("expCategory");
  var body = document.getElementById("expBody");

  document.getElementById("expDate").value = new Date().toISOString().slice(0, 10);

  if (getTotal() === 0) {
    document.getElementById("noBudget").innerHTML =
      'Total budget is not set yet. Please <a href="budget.html">set your budget</a> first.';
  }

  loadCategories(function (cats) {
    cats.forEach(function (c) {
      var option = document.createElement("option");
      option.value = c.name;
      option.textContent = c.name;
      select.appendChild(option);
    });
  });

  function render() {
    var list = getExpenses();
    body.innerHTML = "";
    list.forEach(function (e, index) {
      var row = document.createElement("tr");
      row.innerHTML =
        "<td>" + (index + 1) + "</td>" +
        "<td>" + e.date + "</td>" +
        "<td>" + e.category + "</td>" +
        "<td></td>" +
        "<td>" + rupees(e.amount) + "</td>" +
        '<td><button type="button" data-index="' + index + '">Delete</button></td>';
      row.cells[3].textContent = e.description;
      body.appendChild(row);
    });
    document.getElementById("emptyMsg").style.display = list.length === 0 ? "block" : "none";

    var total = getTotal();
    var spent = totalSpent();
    var left = total - spent;
    document.getElementById("eTotal").textContent = rupees(total);
    document.getElementById("eSpent").textContent = rupees(spent);
    var leftCell = document.getElementById("eLeft");
    leftCell.textContent = rupees(left);
    leftCell.className = left < 0 ? "bad" : "ok";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var desc = document.getElementById("expDesc").value.trim();
    var amount = Number(document.getElementById("expAmount").value);
    var date = document.getElementById("expDate").value;

    if (desc.length < 3) {
      showMessage("expMsg", "Please write a short description (at least 3 letters).", "error");
      return;
    }
    if (!amount || amount <= 0) {
      showMessage("expMsg", "Please enter a valid amount greater than 0.", "error");
      return;
    }
    if (!date) {
      showMessage("expMsg", "Please select a date.", "error");
      return;
    }

    var list = getExpenses();
    list.push({ category: select.value, description: desc, amount: amount, date: date });
    saveExpenses(list);
    form.reset();
    document.getElementById("expDate").value = new Date().toISOString().slice(0, 10);

    var total = getTotal();
    if (total > 0 && totalSpent() > total) {
      showMessage("expMsg", "Expense added, but you have gone over your total budget!", "error");
    } else {
      showMessage("expMsg", "Expense added.", "success");
    }
    render();
  });

  body.addEventListener("click", function (e) {
    if (e.target.tagName === "BUTTON") {
      if (confirm("Delete this expense?")) {
        var list = getExpenses();
        list.splice(Number(e.target.getAttribute("data-index")), 1);
        saveExpenses(list);
        render();
      }
    }
  });

  render();
}

// ---------- Summary page ----------
function initSummary() {
  var body = document.getElementById("sumBody");
  if (!body) return;

  var total = getTotal();
  if (total === 0) {
    document.getElementById("sumNote").innerHTML =
      'Budget is not set yet. Please <a href="budget.html">set your budget</a> first.';
  }

  loadCategories(function (cats) {
    var allocSum = 0;
    var spentSum = 0;
    cats.forEach(function (c) {
      var allocated = Math.round(total * c.percent / 100);
      var spent = spentOn(c.name);
      var left = allocated - spent;
      allocSum += allocated;
      spentSum += spent;

      var row = document.createElement("tr");
      row.innerHTML =
        "<td>" + c.name + "</td>" +
        "<td>" + rupees(allocated) + "</td>" +
        "<td>" + rupees(spent) + "</td>" +
        "<td>" + rupees(left) + "</td>" +
        '<td class="' + (left < 0 ? "bad" : "ok") + '">' + (left < 0 ? "Over budget" : "Within budget") + "</td>";
      body.appendChild(row);
    });

    var totalLeft = allocSum - spentSum;
    document.getElementById("sAlloc").textContent = rupees(allocSum);
    document.getElementById("sSpent").textContent = rupees(spentSum);
    document.getElementById("sLeft").textContent = rupees(totalLeft);
    var status = document.getElementById("sStatus");
    status.textContent = totalLeft < 0 ? "Over budget" : "Within budget";
    status.className = totalLeft < 0 ? "bad" : "ok";
  });

  document.getElementById("printBtn").addEventListener("click", function () {
    window.print();
  });

  document.getElementById("clearAll").addEventListener("click", function () {
    if (confirm("This will delete your budget and all expenses. Continue?")) {
      localStorage.clear();
      location.reload();
    }
  });
}

// ---------- Contact page ----------
function initContact() {
  var form = document.getElementById("contactForm");
  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("cName").value.trim();
    var email = document.getElementById("cEmail").value.trim();
    var phone = document.getElementById("cPhone").value.trim();
    var msg = document.getElementById("cMsg").value.trim();

    if (name.length < 3) {
      showMessage("contactMsg", "Please enter your name (at least 3 letters).", "error");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("contactMsg", "Please enter a valid email address.", "error");
      return;
    }
    if (!/^[6-9][0-9]{9}$/.test(phone)) {
      showMessage("contactMsg", "Mobile number must be 10 digits and start with 6, 7, 8 or 9.", "error");
      return;
    }
    if (msg.length < 10) {
      showMessage("contactMsg", "Message should be at least 10 characters.", "error");
      return;
    }
    showMessage("contactMsg", "Thank you, " + name + "! Your message has been sent.", "success");
    form.reset();
  });
}

initHome();
initBudget();
initExpenses();
initSummary();
initContact();
