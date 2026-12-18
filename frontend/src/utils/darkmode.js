// UPDATE DARK / LIGHT THEME
export const updateTheme = () => {
  const hour = new Date().getHours();
  const isDay = hour >= 6 && hour < 18;

  document.documentElement.setAttribute("data-theme", isDay ? "light" : "dark");
};

// GREETING BERDASARKAN WAKTU
export const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour >= 4 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 18) return "Selamat Sore";

  return "Selamat Malam";
};
