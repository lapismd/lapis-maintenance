// No credential or private data is transferred between the retired and hosted app.
const destination = "https://autocraft.lapis.md/" + location.hash;
document.querySelector("#open-maintenance").href = destination;
try {
  localStorage.removeItem("lapis-maintenance:session:v1");
} catch {}
const cleanup = async () => {
  const scope = new URL("./", location.href).href;
  if ("serviceWorker" in navigator) {
    for (const registration of await navigator.serviceWorker.getRegistrations())
      if (registration.scope === scope) await registration.unregister();
  }
  if ("caches" in globalThis)
    for (const name of await caches.keys())
      if (name.startsWith("lapis-maintenance-assets-"))
        await caches.delete(name);
};
const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
await Promise.race([cleanup().catch(() => {}), timeout]);
location.replace(destination);
