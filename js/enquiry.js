// Design & Marketing enquiry form -> Wix Forms submission (shows up in the admin "Enquiries" tab)
import { wixRequest } from "/js/wix/client.js";

const FORM_ID = "f8e1f202-51ba-4698-becf-96aeb5ebce4c";
const form = document.getElementById("enqForm");

function phoneE164(v) {
  let p = (v || "").replace(/[^\d+]/g, "");
  if (!p) return "";
  if (!p.startsWith("+")) {
    p = p.replace(/^0+/, "");
    if (p.length === 10) p = "+91" + p; else p = "+" + p;
  }
  return p;
}

if (form) {
  const msg = form.querySelector(".enq-msg");
  const btn = form.querySelector("button[type=submit]");
  const say = (t, ok) => { msg.textContent = t; msg.className = "enq-msg " + (ok ? "ok" : "err"); };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const name = (d.get("full_name") || "").trim();
    const email = (d.get("email") || "").trim();
    const message = (d.get("message") || "").trim();
    if (!name || !/^\S+@\S+\.\S+$/.test(email) || !message) {
      say("Please add your name, a valid email and a short project note.", false);
      return;
    }
    const values = {
      full_name: name,
      email,
      enquiry_for: d.get("enquiry_for") || "Design",
      message,
      subscribe: d.get("subscribe") === "on"
    };
    const phone = phoneE164(d.get("phone"));
    if (phone) values.phone = phone;
    const company = (d.get("company") || "").trim();
    if (company) values.company = company;
    const services = d.getAll("services");
    if (services.length) values.services = services;
    if (d.get("budget")) values.budget = d.get("budget");

    btn.disabled = true; say("Sending…", true);
    try {
      await wixRequest("/form-submission-service/v4/submissions", { body: { submission: { formId: FORM_ID, submissions: values } } });
      form.reset();
      say("Thank you! Your enquiry reached Rajesh. Expect a reply within one working day.", true);
    } catch (err) {
      console.error(err);
      // Fallback so no lead is lost: open the visitor's email app with the details filled in
      const body = Object.entries(values).map(([k, v]) => k + ": " + (Array.isArray(v) ? v.join(", ") : v)).join("\n");
      say("Couldn't send just now, opening your email app instead…", false);
      location.href = "mailto:rajesh.salipalli@gmail.com?subject=" + encodeURIComponent("Enquiry: " + values.enquiry_for + " (" + name + ")") + "&body=" + encodeURIComponent(body);
    } finally {
      btn.disabled = false;
    }
  });
}
