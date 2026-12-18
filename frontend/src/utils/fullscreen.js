export function openFullscreen(id) {
  const element = document.getElementById(`camera-${id}`);

  if (element?.requestFullscreen) {
    element.requestFullscreen();
  }
}
