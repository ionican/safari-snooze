const api = globalThis.browser ?? globalThis.chrome;

async function render() {
  const { snoozed = [], diag = [] } = await api.storage.local.get(["snoozed", "diag"]);
  const list = document.getElementById("list");
  list.replaceChildren();
  document.getElementById("empty").hidden = snoozed.length > 0;

  for (const s of [...snoozed].sort((a, b) => a.wake - b.wake)) {
    const li = document.createElement("li");
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = new Date(s.wake).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const link = document.createElement("a");
    link.href = s.url;
    link.textContent = s.title;
    const openNow = document.createElement("button");
    openNow.textContent = "Open now";
    openNow.onclick = () => remove(s, true);
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.onclick = () => remove(s, false);
    li.append(when, " — ", link, openNow, cancel);
    list.append(li);
  }
  document.getElementById("diag").textContent = JSON.stringify(diag, null, 2);
}

async function remove(item, open) {
  const { snoozed = [] } = await api.storage.local.get("snoozed");
  await api.storage.local.set({ snoozed: snoozed.filter((s) => s.id !== item.id) });
  await api.alarms.clear("wake:" + item.id);
  if (open) await api.tabs.create({ url: item.url });
  render();
}

api.storage.onChanged.addListener(render);
render();
