/*
 * Booking widget of tubdays.com. No dependencies, cookies or storage. Cached on other sites, so a
 * breaking change goes to v2.js.
 *
 * <script src="https://tubdays.com/widget/v1.js" data-company="slug"></script>
 * data-button="Broneeri" shows a button that opens the booking; data-color="#rrggbb" is the accent.
 */
(function () {
  var script = document.currentScript;
  var slug = script && script.getAttribute("data-company");
  if (!slug) return;

  var origin = new URL(script.src).origin;
  var color = script.getAttribute("data-color");
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) color = null;
  var src = origin + "/vidin/" + encodeURIComponent(slug) + (color ? "?color=" + encodeURIComponent(color) : "");
  var label = script.getAttribute("data-button");

  function frame() {
    var iframe = document.createElement("iframe");
    iframe.src = src;
    iframe.title = "Broneerimine";
    iframe.style.cssText = "display:block;width:100%;height:600px;border:0";
    window.addEventListener("message", function (event) {
      // Only the portal, and only this frame: a page may hold several.
      if (event.origin !== origin || event.source !== iframe.contentWindow) return;
      var data = event.data;
      if (!data || data.type !== "tunn-widget:height") return;
      var height = data.height;
      if (typeof height === "number" && height > 0 && height < 20000) iframe.style.height = Math.ceil(height) + "px";
    });
    return iframe;
  }

  function popupButton() {
    var button = document.createElement("button");
    var dialog;
    button.type = "button";
    button.textContent = label || "Broneeri";
    var background = color || "#171717";
    var rgb = parseInt(background.slice(1), 16);
    // Black text on a light accent, white on a dark one.
    var light = 299 * (rgb >> 16) + 587 * ((rgb >> 8) & 255) + 114 * (rgb & 255) > 150000;
    button.style.cssText =
      "font:inherit;padding:12px 24px;border:0;border-radius:6px;cursor:pointer;background:" +
      background +
      ";color:" +
      (light ? "#000" : "#fff");
    button.onclick = function () {
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.style.cssText =
          "box-sizing:border-box;width:min(42rem,96vw);max-width:96vw;max-height:92vh;overflow:auto;padding:0;border:0;border-radius:8px;background:#fff";
        var close = document.createElement("button");
        close.type = "button";
        close.textContent = "Sulge";
        close.style.cssText =
          "display:block;margin-left:auto;padding:12px 16px;border:0;background:none;color:#171717;font:inherit;cursor:pointer";
        close.onclick = function () {
          dialog.close();
        };
        dialog.appendChild(close);
        dialog.appendChild(frame());
        document.body.appendChild(dialog);
      }
      dialog.showModal();
    };
    return button;
  }

  function insert() {
    var element = label === null ? frame() : popupButton();
    // Where the tag is, unless it was pasted into <head>.
    if (document.body.contains(script)) script.parentNode.insertBefore(element, script.nextSibling);
    else document.body.appendChild(element);
  }

  if (document.body && (document.body.contains(script) || document.readyState !== "loading")) insert();
  else document.addEventListener("DOMContentLoaded", insert);
})();
