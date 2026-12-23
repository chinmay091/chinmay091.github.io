// The command in Contact. In Windows PowerShell, plain `curl` is something else, so it gets the full name there.
const command = document.querySelector(".try code");
if (/Windows/.test(navigator.userAgent)) command.textContent = command.textContent.replace(/^curl /, "curl.exe ");

const copy = document.querySelector(".try button");
let back = 0;
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(command.textContent);
    copy.textContent = "Copied";
  } catch { // not allowed here: select it instead, ready for Ctrl+C
    getSelection().selectAllChildren(command);
    copy.textContent = "Selected";
  }
  clearTimeout(back);
  back = setTimeout(() => { copy.textContent = "Copy"; }, 1800);
});
