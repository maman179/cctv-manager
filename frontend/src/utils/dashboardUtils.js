// KELOMPOKKAN KAMERA BERDASARKAN AKUN
export function groupCamerasByAccount(groups, currentAccount) {
  const accountGroups = {};

  groups.forEach((group) => {
    (group.cameras || []).forEach((camera) => {
      // Batasi kamera berdasarkan akun login
      if (camera.account !== currentAccount) return;

      const account = camera.account || "Tidak diketahui";

      if (!accountGroups[account]) {
        accountGroups[account] = [];
      }

      accountGroups[account].push({
        ...camera,
        groupName: group.name,
        groupId: group._id,
      });
    });
  });

  return accountGroups;
}

// FILTER KAMERA
export function filterCameras(accountGroups, search) {
  return Object.entries(accountGroups)
    .map(([account, cameras]) => {
      const filtered = cameras.filter((camera) => {
        const keyword = search.toLowerCase();

        return (
          camera.name?.toLowerCase().includes(keyword) ||
          camera.ip?.toLowerCase().includes(keyword) ||
          camera.account?.toLowerCase().includes(keyword) ||
          camera.groupName?.toLowerCase().includes(keyword) ||
          String(camera.id).includes(keyword)
        );
      });

      return [account, filtered];
    })
    .filter(([account, cameras]) => cameras.length > 0);
}

// TOTAL KAMERA
export function countCameras(accountGroups) {
  return Object.values(accountGroups).reduce(
    (total, cameras) => total + cameras.length,
    0,
  );
}
