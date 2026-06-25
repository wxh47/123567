import * as THREE from "three";
import gsap from "gsap";

const gameData = [
  { name: "Counter-Strike 2", desc: "二十多年来，Counter-Strike 提供了精湛的竞技体验。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/730/header_schinese.jpg" },
  { name: "Dota 2", desc: "全球玩家每天化身百余名英雄展开对战，总能找到新的战术节奏。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/570/header.jpg" },
  { name: "PUBG: BATTLEGROUNDS", desc: "紧张刺激的胜者为王射击游戏，在不断缩小的安全区中求生。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/578080/841ea38bc58cabb70aef65365cf50bc2d79329d9/header.jpg" },
  { name: "Grand Theft Auto V", desc: "三位主角误打误撞卷入洛圣都最危险的犯罪故事。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/271590/header.jpg" },
  { name: "Apex Legends", desc: "免费英雄射击游戏，掌控独特传奇角色并体验小队战术。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1172470/0bd74245b869287a2dc7f682e6013f7ed08d98e3/header.jpg" },
  { name: "赛博朋克 2077", desc: "开放世界动作冒险 RPG，故事发生在权力与改造交织的夜之城。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/4e88035f3a75e69e0ef2005fc611a7fafcb227e1/header_schinese.jpg" },
  { name: "艾尔登法环", desc: "以黑暗奇幻世界为舞台的动作 RPG，探索未知并挑战险境。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg" },
  { name: "巫师 3：狂猎", desc: "成为利维亚的杰洛特，在广阔世界中追寻希里。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/292030/eb2f071040ff86119feb2bd97e2cd283cc40b7e5/header_schinese.jpg" },
  { name: "Stardew Valley", desc: "继承旧农场，适应小镇生活并经营出新的日常。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg" },
  { name: "博德之门 3", desc: "以龙与地下城为背景，强调选择、同伴与叙事的角色扮演游戏。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1086940/48a2fcbda8565bb45025e98fd8ebde8a7203f6a0/header.jpg" },
  { name: "Red Dead Redemption 2", desc: "亚瑟与范德林德帮众在旧时代尾声中逃亡。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg" },
  { name: "永劫无间", desc: "享受远近结合的华丽战斗，在生存竞技中成为赢家。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1203220/header.jpg" },
  { name: "文明 6", desc: "建立经得起时间考验的文明帝国。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/289070/header.jpg" },
  { name: "全面战争：战锤 2", desc: "探索奇幻大陆，体验宏大战役与派系冲突。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/594570/header.jpg" },
  { name: "森林之子", desc: "在孤岛上制作工具、建造住所，并努力生存。", cover: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1326470/header.jpg" },
];

let state = null;

function setPanelOpen(isOpen) {
  if (!state) return;
  state.isLoginPanelOpen = isOpen;
  state.loginWrapper.classList.toggle("pointer-events-none", !isOpen);
  state.loginWrapper.classList.toggle("pointer-events-auto", isOpen);
  state.loginBackdrop.classList.toggle("visible", isOpen);
  gsap.to(state.panelLogin, {
    opacity: isOpen ? 1 : 0,
    scale: isOpen ? 1 : 0.75,
    duration: isOpen ? 0.5 : 0.3,
    ease: isOpen ? "back.out(1.2)" : "power2.inOut",
  });
  gsap.to(state.btnLogin, {
    opacity: isOpen ? 0 : 1,
    scale: isOpen ? 0.8 : 1,
    duration: isOpen ? 0.3 : 0.4,
    delay: isOpen ? 0 : 0.2,
    onStart: () => {
      state.btnLogin.style.pointerEvents = isOpen ? "none" : "auto";
    },
  });
  hideTooltip();
  clearHoveredMesh();
}

function hideTooltip() {
  if (!state) return;
  clearTimeout(state.hoverTimeout);
  state.tooltip.style.opacity = "0";
  state.tooltip.style.transform = "scale(0.95)";
  state.tooltip.classList.add("hidden");
}

function clearHoveredMesh() {
  if (!state?.hoveredMesh) return;
  const mesh = state.hoveredMesh;
  gsap.to(mesh.scale, { x: 1, y: 1, z: 1, duration: 0.4 });
  gsap.to(mesh.position, { z: mesh.userData.originalZ, duration: 0.4 });
  gsap.to(mesh.material, { opacity: 0.65, duration: 0.4 });
  gsap.to(mesh.material.color, { r: 0.53, g: 0.53, b: 0.6, duration: 0.4 });
  state.hoveredMesh = null;
}

function initLoginScene() {
  if (state || !document.querySelector(".three-login-page")) return;

  const container = document.getElementById("webgl-container");
  const btnLogin = document.getElementById("btn-login");
  const loginWrapper = document.getElementById("login-wrapper");
  const loginBackdrop = document.getElementById("login-backdrop");
  const panelLogin = document.getElementById("panel-login");
  const btnCloseLogin = document.getElementById("btn-close-login");
  const tooltip = document.getElementById("floating-tooltip");
  const tooltipTitle = document.getElementById("tooltip-title");
  const tooltipDesc = document.getElementById("tooltip-desc");
  if (!container || !btnLogin || !loginWrapper || !loginBackdrop || !panelLogin || !btnCloseLogin || !tooltip) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 0, 30);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));

  const coverWall = new THREE.Group();
  scene.add(coverWall);

  const textureLoader = new THREE.TextureLoader();
  textureLoader.setCrossOrigin("anonymous");
  const materials = gameData.map((game) => {
    const texture = textureLoader.load(game.cover);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      opacity: 0.65,
      color: 0x888899,
      roughness: 0.4,
    });
  });

  const coverMeshes = [];
  const geometry = new THREE.PlaneGeometry(8, 3.75);
  const cols = 15;
  const rows = 11;
  const gapX = 8.2;
  const gapY = 3.9;

  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const game = gameData[(i * 13 + j * 7) % gameData.length];
      const mesh = new THREE.Mesh(geometry, materials[(i * 13 + j * 7) % materials.length].clone());
      mesh.position.set((i - cols / 2) * gapX + (j % 2 === 0 ? gapX / 2 : 0), (j - rows / 2) * gapY, 0);
      mesh.userData = { originalZ: 0, gameInfo: game };
      coverWall.add(mesh);
      coverMeshes.push(mesh);
    }
  }

  coverWall.rotation.z = -0.15;
  coverWall.rotation.y = -0.05;
  coverWall.rotation.x = 0.05;

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2(-1, -1);
  const clock = new THREE.Clock();
  const currentMousePos = { clientX: 0, clientY: 0 };

  state = {
    scene,
    camera,
    renderer,
    coverWall,
    coverMeshes,
    materials,
    geometry,
    raycaster,
    mouse,
    clock,
    currentMousePos,
    btnLogin,
    loginWrapper,
    loginBackdrop,
    panelLogin,
    btnCloseLogin,
    tooltip,
    tooltipTitle,
    tooltipDesc,
    hoveredMesh: null,
    hoverTimeout: null,
    hasMouse: false,
    isLoginPanelOpen: false,
    animationFrame: 0,
  };

  const onMouseMove = (event) => {
    if (!state) return;
    state.hasMouse = true;
    state.mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    state.mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
    state.currentMousePos.clientX = event.clientX;
    state.currentMousePos.clientY = event.clientY;
  };

  const onResize = () => {
    if (!state) return;
    state.camera.aspect = window.innerWidth / window.innerHeight;
    state.camera.updateProjectionMatrix();
    state.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  state.onMouseMove = onMouseMove;
  state.onResize = onResize;
  window.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("resize", onResize);
  btnLogin.addEventListener("click", () => setPanelOpen(true));
  btnCloseLogin.addEventListener("click", () => setPanelOpen(false));

  animate();
}

function animate() {
  if (!state) return;
  state.animationFrame = requestAnimationFrame(animate);
  const elapsedTime = state.clock.getElapsedTime();
  state.coverWall.position.x = Math.sin(elapsedTime * 0.1) * 3;
  state.coverWall.position.y = Math.cos(elapsedTime * 0.15) * 2;

  if (!state.isLoginPanelOpen && state.hasMouse) {
    state.raycaster.setFromCamera(state.mouse, state.camera);
    const intersects = state.raycaster.intersectObjects(state.coverMeshes);
    if (intersects.length > 0) {
      const object = intersects[0].object;
      if (state.hoveredMesh !== object) {
        clearHoveredMesh();
        state.hoveredMesh = object;
        gsap.to(object.scale, { x: 1.15, y: 1.15, z: 1.15, duration: 0.5, ease: "back.out(1.5)" });
        gsap.to(object.position, { z: 2, duration: 0.5, ease: "power2.out" });
        gsap.to(object.material, { opacity: 1, duration: 0.3 });
        gsap.to(object.material.color, { r: 1, g: 1, b: 1, duration: 0.3 });
        hideTooltip();
        state.hoverTimeout = setTimeout(showTooltipForHover, 600);
      }
    } else {
      clearHoveredMesh();
      hideTooltip();
    }
  }

  state.renderer.render(state.scene, state.camera);
}

function showTooltipForHover() {
  if (!state || state.isLoginPanelOpen || !state.hoveredMesh) return;
  const info = state.hoveredMesh.userData.gameInfo;
  state.tooltipTitle.innerText = info.name;
  state.tooltipDesc.innerText = info.desc;

  let posX = state.currentMousePos.clientX + 20;
  let posY = state.currentMousePos.clientY + 20;
  if (posX + 320 > window.innerWidth) posX = state.currentMousePos.clientX - 340;
  if (posY + 150 > window.innerHeight) posY = state.currentMousePos.clientY - 170;

  state.tooltip.style.left = `${posX}px`;
  state.tooltip.style.top = `${posY}px`;
  state.tooltip.classList.remove("hidden");
  requestAnimationFrame(() => {
    if (!state) return;
    state.tooltip.style.opacity = "1";
    state.tooltip.style.transform = "scale(1)";
  });
}

function disposeLoginScene() {
  if (!state || document.querySelector(".three-login-page")) return;
  cancelAnimationFrame(state.animationFrame);
  window.removeEventListener("mousemove", state.onMouseMove);
  window.removeEventListener("resize", state.onResize);
  state.coverMeshes.forEach((mesh) => mesh.material.dispose());
  state.materials.forEach((material) => {
    material.map?.dispose();
    material.dispose();
  });
  state.geometry.dispose();
  state.renderer.dispose();
  state = null;
}

function syncLoginScene() {
  initLoginScene();
  disposeLoginScene();
}

document.addEventListener("DOMContentLoaded", syncLoginScene);
new MutationObserver(syncLoginScene).observe(document.documentElement, {
  childList: true,
  subtree: true,
});
