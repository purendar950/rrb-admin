/* Loaded as a classic script before the module graph. Diagnoses why the app
   never starts. CSP allows it because it is same-origin. */
(function () {
  function show(message) {
    var app = document.getElementById('app');
    if (!app || app.dataset.bootError) return;
    app.dataset.bootError = '1';
    app.textContent = '';
    var box = document.createElement('div');
    box.className = 'banner banner-danger';
    box.setAttribute('role', 'alert');
    box.style.margin = '24px';
    box.textContent = message;
    app.appendChild(box);
  }

  window.addEventListener('error', function (event) {
    show('JavaScript error: ' + (event.message || 'unknown') +
      (event.filename ? ' @ ' + event.filename.split('/').pop() : ''));
  });
  window.addEventListener('unhandledrejection', function (event) {
    show('Promise error: ' + ((event.reason && event.reason.message) || event.reason || 'unknown'));
  });

  var moduleScript = document.querySelector('script[type="module"]');
  if (moduleScript) {
    moduleScript.addEventListener('error', function () {
      show('Module failed to load: ' + moduleScript.src);
    });
  }

  setTimeout(function () {
    if (!window.__ADMIN_BOOTED) {
      show('Modules did not start within 8 seconds. Check the browser console/network and CSP.');
    }
  }, 8000);
})();
