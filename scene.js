let scene; // 保存 Three.js 3D 場景實例
let camera; // 保存透視攝影機實例
let renderer; // 保存 Three.js WebGL 渲染器實例
let viewSize = 34; // 保存目前套用的透視攝影機視野角度
let zoomOffset = 0; // 保存使用者透過滾輪累積的縮放偏移量
let animatedPeople = []; // 保存所有需要逐影格更新的散步者與單車騎士
let ripples = []; // 保存水面波紋物件以便做輕微動畫
let clock; // 保存計算每影格時間差的計時器
let sharedAssets = null; // 保存共用的材質與幾何體，避免重複建立消耗效能
let cameraTarget = null; // 保存攝影機環繞旋轉時注視的場景中心
let cameraDistance = 0; // 保存攝影機與場景中心之間的固定距離
let cameraAzimuth = 0; // 保存攝影機環繞場景的水平方位角
let cameraElevation = 35; // 保存攝影機俯視角度並限制在 15 至 90 度
let cameraControlEnabled = false; // 記錄攝影機拖曳控制是否已啟用
let cameraDragging = false; // 記錄使用者是否正在拖曳旋轉攝影機
let cameraPointerId = null; // 保存目前控制攝影機的滑鼠指標識別碼
let lastPointerX = 0; // 保存上一影格的滑鼠水平位置
let lastPointerY = 0; // 保存上一影格的滑鼠垂直位置
let cameraToggleButton = null; // 保存攝影機控制按鈕元素
let walkableSurfaces = []; // 保存允許玩家點擊移動的浮島平台與橋面
let playerCharacter = null; // 保存可由玩家自訂並直接操控的角色
let playerEntry = null; // 保存玩家角色在動畫更新清單中的項目
let playerPath = []; // 保存玩家目前目的地的安全移動路徑
let playerPathIndex = 0; // 保存玩家目前正在前往的路徑節點
let destinationMarker = null; // 保存顯示玩家點擊目的地的地面標記
let playerStatusElement = null; // 保存玩家設定面板的操作狀態文字
let stampStations = []; // 保存五個集章處資料與各自的 3D 圓圈
let activeStampId = null; // 保存目前顯示地點說明的集章處編號
let stampFeedbackText = ""; // 保存最近一次蓋章完成提示文字
let stampFeedbackUntil = 0; // 保存最近一次蓋章提示的結束時間
let stampsCompleteNotified = false; // 記錄全部集章完成訊息是否已顯示過

const islandCenters = [-5.2, 0, 5.2]; // 設定三座方形平台的水平 X 軸中心座標
const islandSize = 4.7; // 設定每座方形平台的邊長
const deckHeight = 0.88; // 設定平台行走表面的高度

function initializeScene() { // 初始化 Three.js 場景、燈光、平台、橋樑與人物
  scene = new THREE.Scene(); // 建立新的 Three.js 場景
  scene.background = new THREE.Color(0xc9e7f2); // 設定柔和淡藍色背景
  scene.fog = new THREE.Fog(0xc9e7f2, 26, 62); // 加入遠景霧氣營造空間深度

  viewSize = computeDefaultFov(windowWidth / windowHeight); // 依螢幕寬高比計算預設視野角度
  camera = new THREE.PerspectiveCamera(viewSize, windowWidth / windowHeight, 0.1, 140); // 建立透視攝影機
  camera.position.set(12.5, 15.5, 18); // 將攝影機放在右上方斜俯視位置
  camera.lookAt(0, 0.7, 0); // 讓攝影機看向三座平台的中心區域
  cameraTarget = new THREE.Vector3(0, 0.7, 0); // 設定攝影機環繞旋轉時注視的場景中心
  cameraDistance = camera.position.distanceTo(cameraTarget); // 計算並固定攝影機與場景中心的距離
  syncOrbitAnglesFromCamera(); // 依初始攝影機位置計算水平與俯視角度

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); // 建立抗鋸齒 WebGL 渲染器
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // 限制最高像素比以兼顧畫質與效能
  renderer.setSize(windowWidth, windowHeight); // 設定渲染器尺寸與視窗一致
  renderer.shadowMap.enabled = true; // 啟用陰影貼圖功能
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 使用 PCFSoftShadowMap 產生柔和陰影
  renderer.outputColorSpace = THREE.SRGBColorSpace; // 設定正確的色彩輸出空間
  renderer.toneMapping = THREE.ACESFilmicToneMapping; // 套用電影級色調映射
  renderer.toneMappingExposure = 1.12; // 微調整體畫面亮度
  renderer.domElement.className = "three-scene"; // 為渲染畫布加上 CSS 類別名稱
  document.body.appendChild(renderer.domElement); // 將 Three.js 畫布掛載到網頁中
  setupCameraControls(); // 設定攝影機按鈕與滑鼠拖曳事件

  sharedAssets = createSharedAssets(); // 建立並快取共用的材質與幾何體

  setupLights(); // 建立環境光與投射柔和陰影的主方向光
  addWater(); // 建立淡藍色水面與水紋
  const stripeTexture = createStripeTexture(); // 建立平台側面使用的黃黑斜紋貼圖

  walkableSurfaces = []; // 重設可供玩家點擊的行走表面清單
  islandCenters.forEach((centerX, islandIndex) => { // 依序建立三座方形平台與其物件
    addIsland(centerX, islandIndex, stripeTexture); // 建立單座平台、樹、長椅與路燈
  }); // 結束三座平台建立迴圈

  addBridges(); // 建立連接平台的木橋與黃色欄杆
  setupStampStations(); // 在平台與橋樑周邊建立五個集章處
  addPeople(); // 建立可在平台與橋上移動的散步者與單車騎士
  setupPlayerCharacter(); // 建立玩家可自訂並控制的角色
  setupPlayerControls(); // 綁定角色設定表單與點擊移動控制

  clock = new THREE.Clock(); // 初始化動畫計時器
  renderer.setAnimationLoop(renderScene); // 啟動持續渲染與動畫迴圈
} // 結束 initializeScene 函式

function computeDefaultFov(aspect) { // 依畫面寬高比計算合適的預設視野角度
  const safeAspect = Math.max(aspect || 1, 0.4); // 避免除以零或極端寬高比
  return THREE.MathUtils.clamp(Math.max(34, 31 / safeAspect) + zoomOffset, 20, 84); // 回傳限制範圍內的 FOV
} // 結束 computeDefaultFov 函式

function setupCameraControls() { // 綁定攝影機模式按鈕與滑鼠左鍵拖曳事件
  cameraToggleButton = document.getElementById("camera-toggle"); // 取得攝影機控制按鈕
  cameraToggleButton.addEventListener("click", toggleCameraControl); // 點擊按鈕切換攝影機控制模式
  renderer.domElement.addEventListener("pointerdown", handleCameraPointerDown); // 在渲染畫布上偵測滑鼠按下
  window.addEventListener("pointermove", handleCameraPointerMove); // 持續追蹤滑鼠移動以旋轉攝影機
  window.addEventListener("pointerup", handleCameraPointerUp); // 在滑鼠放開時結束攝影機拖曳
  window.addEventListener("pointercancel", handleCameraPointerUp); // 在指標操作取消時安全結束拖曳
} // 結束攝影機控制事件設定

function toggleCameraControl() { // 切換攝影機操作模式並更新按鈕狀態
  cameraControlEnabled = !cameraControlEnabled; // 反轉攝影機控制啟用狀態
  document.body.classList.toggle("camera-active", cameraControlEnabled); // 更新畫面游標的控制模式樣式
  cameraToggleButton.setAttribute("aria-pressed", String(cameraControlEnabled)); // 更新按鈕的無障礙狀態
  if (!cameraControlEnabled) { // 若關閉控制模式便停止目前拖曳
    cameraDragging = false; // 結束攝影機旋轉操作
    cameraPointerId = null; // 清除目前控制中的滑鼠指標
  } // 結束關閉模式處理
  updateCameraButtonLabel(); // 更新按鈕文字與目前攝影機角度
} // 結束攝影機控制模式切換

function updateCameraButtonLabel() { // 顯示攝影機控制狀態與目前俯視角度
  const status = cameraControlEnabled ? "開啟" : "關閉"; // 依控制模式設定狀態文字
  const angle = cameraControlEnabled ? "（" + Math.round(cameraElevation) + "°）" : ""; // 僅在啟用時顯示角度
  cameraToggleButton.textContent = "攝影機控制：" + status + angle; // 更新按鈕上的繁體中文說明
} // 結束攝影機按鈕文字更新

function handleCameraPointerDown(event) { // 開始以滑鼠左鍵拖曳旋轉攝影機
  if (!cameraControlEnabled || event.button !== 0) { // 僅在啟用模式且按下滑鼠左鍵時操作
    return; // 忽略其他按鍵或未啟用時的指標事件
  } // 結束輸入條件檢查
  event.preventDefault(); // 避免拖曳畫面時觸發瀏覽器預設選取
  cameraDragging = true; // 標記攝影機進入拖曳狀態
  cameraPointerId = event.pointerId; // 記錄本次拖曳的指標識別碼
  lastPointerX = event.clientX; // 記錄拖曳起始水平位置
  lastPointerY = event.clientY; // 記錄拖曳起始垂直位置
  renderer.domElement.setPointerCapture(event.pointerId); // 即使游標移出畫布仍持續接收拖曳事件
} // 結束攝影機拖曳起始處理

function handleCameraPointerMove(event) { // 依滑鼠水平與垂直移動旋轉攝影機
  if (!cameraControlEnabled || !cameraDragging || event.pointerId !== cameraPointerId) { // 忽略未啟用或非目前拖曳指標
    return; // 不在有效拖曳時更新攝影機
  } // 結束拖曳狀態檢查
  const deltaX = event.clientX - lastPointerX; // 計算滑鼠水平移動距離
  const deltaY = event.clientY - lastPointerY; // 計算滑鼠垂直移動距離
  cameraAzimuth -= deltaX * 0.008; // 依水平拖曳量環繞旋轉攝影機
  cameraElevation = THREE.MathUtils.clamp(cameraElevation - deltaY * 0.35, 15, 90); // 將垂直拖曳角度限制在 15 至 90 度
  lastPointerX = event.clientX; // 更新上一影格的水平位置
  lastPointerY = event.clientY; // 更新上一影格的垂直位置
  updateCameraOrbit(); // 依最新方位與俯視角度更新攝影機位置
  updateCameraButtonLabel(); // 即時顯示目前攝影機俯視角度
} // 結束攝影機拖曳移動處理

function handleCameraPointerUp(event) { // 在滑鼠左鍵放開後結束攝影機旋轉
  if (!cameraDragging || event.pointerId !== cameraPointerId) { // 僅處理目前攝影機拖曳所使用的指標
    return; // 忽略其他指標的放開事件
  } // 結束指標識別檢查
  cameraDragging = false; // 結束攝影機拖曳狀態
  if (renderer.domElement.hasPointerCapture(event.pointerId)) { // 確認畫布目前仍持有指標捕捉
    renderer.domElement.releasePointerCapture(event.pointerId); // 釋放滑鼠指標捕捉
  } // 結束指標捕捉釋放檢查
  cameraPointerId = null; // 清除目前控制中的滑鼠指標
} // 結束攝影機拖曳結束處理

function syncOrbitAnglesFromCamera() { // 由初始攝影機座標計算球面旋轉角度
  const offset = camera.position.clone().sub(cameraTarget); // 計算攝影機相對於注視中心的座標
  cameraAzimuth = Math.atan2(offset.x, offset.z); // 取得攝影機水平環繞角度
  cameraElevation = THREE.MathUtils.radToDeg(Math.asin(offset.y / cameraDistance)); // 取得攝影機俯視高度角
} // 結束初始攝影機角度計算

function updateCameraOrbit() { // 依球面座標更新攝影機位置與朝向
  const elevationRadians = THREE.MathUtils.degToRad(cameraElevation); // 將俯視角度轉為弧度
  const horizontalDistance = cameraDistance * Math.cos(elevationRadians); // 計算攝影機水平距離
  camera.position.set(cameraTarget.x + horizontalDistance * Math.sin(cameraAzimuth), cameraTarget.y + cameraDistance * Math.sin(elevationRadians), cameraTarget.z + horizontalDistance * Math.cos(cameraAzimuth)); // 設定環繞場景中心的新攝影機座標
  camera.lookAt(cameraTarget); // 讓攝影機持續朝向場景中心
} // 結束攝影機球面位置更新

function createSharedAssets() { // 建立並集中管理可共用的幾何體與材質
  return { // 回傳共用資源物件
    waterMat: new THREE.MeshStandardMaterial({ color: 0x9bd5e7, roughness: 0.36, metalness: 0.08 }), // 淡藍色水面材質
    rippleMat: new THREE.MeshBasicMaterial({ color: 0xd5f3f5, transparent: true, opacity: 0.18 }), // 水紋材質
    deckTopMat: new THREE.MeshStandardMaterial({ color: 0xf5f0e2, roughness: 0.9 }), // 平台表面材質
    trimMat: new THREE.MeshStandardMaterial({ color: 0xd0c8b7, roughness: 0.8 }), // 平台邊框材質
    trunkMat: new THREE.MeshStandardMaterial({ color: 0x8a5838, roughness: 0.9 }), // 樹幹材質
    trunkGeo: new THREE.CylinderGeometry(0.16, 0.22, 1.32, 7), // 低多邊形樹幹幾何體
    greenCrownMats: [ // 綠色樹冠三層色階材質
      new THREE.MeshStandardMaterial({ color: 0x68a96f, flatShading: true, roughness: 0.92 }), // 綠樹冠底層材質
      new THREE.MeshStandardMaterial({ color: 0x4f985e, flatShading: true, roughness: 0.92 }), // 綠樹冠中層材質
      new THREE.MeshStandardMaterial({ color: 0x83bb78, flatShading: true, roughness: 0.92 }) // 綠樹冠頂層材質
    ], // 結束綠色樹冠材質陣列
    purpleCrownMats: [ // 紫色樹冠三層色階材質
      new THREE.MeshStandardMaterial({ color: 0x9c75c6, flatShading: true, roughness: 0.92 }), // 紫樹冠底層材質
      new THREE.MeshStandardMaterial({ color: 0x805bad, flatShading: true, roughness: 0.92 }), // 紫樹冠中層材質
      new THREE.MeshStandardMaterial({ color: 0xb490d1, flatShading: true, roughness: 0.92 }) // 紫樹冠頂層材質
    ], // 結束紫色樹冠材質陣列
    benchWoodMat: new THREE.MeshStandardMaterial({ color: 0xb87943, roughness: 0.82 }), // 長椅木料材質
    benchDarkMat: new THREE.MeshStandardMaterial({ color: 0x70472e, roughness: 0.88 }), // 長椅椅腳材質
    lampMetalMat: new THREE.MeshStandardMaterial({ color: 0x53616a, metalness: 0.42, roughness: 0.5 }), // 路燈燈桿材質
    lampBulbMat: new THREE.MeshStandardMaterial({ color: 0xffe6a3, emissive: 0xffcf72, emissiveIntensity: 0.45, roughness: 0.35 }), // 路燈燈泡材質
    bridgeDeckMat: new THREE.MeshStandardMaterial({ color: 0xc7ab7b, roughness: 0.88 }), // 橋面材質
    bridgeRailMat: new THREE.MeshStandardMaterial({ color: 0xf2c84b, roughness: 0.55 }), // 黃色欄杆材質
    skinMat: new THREE.MeshStandardMaterial({ color: 0xe4b18a, roughness: 0.82 }), // 人物膚色材質
    trousersMat: new THREE.MeshStandardMaterial({ color: 0x344653, roughness: 0.9 }), // 行人長褲材質
    cyclistTrousersMat: new THREE.MeshStandardMaterial({ color: 0x394550, roughness: 0.9 }), // 騎士長褲材質
    rubberMat: new THREE.MeshStandardMaterial({ color: 0x303a40, roughness: 0.88 }), // 車輪與座墊材質
    bikeFrameMat: new THREE.MeshStandardMaterial({ color: 0x48a7a3, metalness: 0.2, roughness: 0.58 }) // 單車車架材質
  }; // 結束共用資源物件回傳
} // 結束 createSharedAssets 函式

function setupLights() { // 建立環境光與投射柔和陰影的平行光
  const ambient = new THREE.HemisphereLight(0xe9f7ff, 0x7d8c70, 2.0); // 建立天空與地面雙色環境光
  scene.add(ambient); // 將環境光加入場景

  const sunlight = new THREE.DirectionalLight(0xfff0cf, 3.2); // 建立主方向光模擬陽光
  sunlight.position.set(-8, 15, 9); // 設定陽光照射方向
  sunlight.castShadow = true; // 啟用主光源投射陰影
  sunlight.shadow.mapSize.set(2048, 2048); // 設定高解析度陰影貼圖
  sunlight.shadow.camera.left = -18; // 設定陰影視錐左邊界
  sunlight.shadow.camera.right = 18; // 設定陰影視錐右邊界
  sunlight.shadow.camera.top = 18; // 設定陰影視錐上邊界
  sunlight.shadow.camera.bottom = -18; // 設定陰影視錐下邊界
  sunlight.shadow.bias = -0.00025; // 微調陰影偏移避免條紋瑕疵
  sunlight.shadow.radius = 5; // 柔化陰影邊緣
  scene.add(sunlight); // 將主方向光加入場景
} // 結束 setupLights 函式

function addWater() { // 建立淡藍色水面與水紋環
  const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), sharedAssets.waterMat); // 建立大型水平水面
  water.rotation.x = -Math.PI / 2; // 將平面旋轉為水平朝上
  water.position.y = -0.33; // 將水面設在平台下方
  water.receiveShadow = true; // 讓水面接收平台與橋樑陰影
  scene.add(water); // 將水面加入場景

  ripples = []; // 清空水紋陣列
  const rippleGeo = new THREE.TorusGeometry(1.2, 0.012, 5, 64); // 建立水紋圓環幾何體
  for (let index = 0; index < 17; index += 1) { // 建立 17 道水紋
    const ripple = new THREE.Mesh(rippleGeo, sharedAssets.rippleMat); // 建立單一水紋網格
    const baseScale = 1 + index * 0.18; // 依索引計算水紋大小倍率
    ripple.scale.set(baseScale, baseScale, 1); // 套用縮放倍率
    ripple.rotation.x = Math.PI / 2; // 將水紋轉為水平
    ripple.position.set((index % 5 - 2) * 3.7, -0.31, Math.floor(index / 5) * 3.3 - 4.5); // 分散排列水紋位置
    ripple.userData.phase = index * 0.7; // 記錄水紋動畫相位
    ripple.userData.baseScale = baseScale; // 記錄原始縮放倍率
    scene.add(ripple); // 將水紋加入場景
    ripples.push(ripple); // 存入陣列供動畫更新
  } // 結束水紋建立迴圈
} // 結束 addWater 函式

function createStripeTexture() { // 動態繪製平台側面用的黃黑斜條紋貼圖
  const canvas = document.createElement("canvas"); // 建立離線畫布
  canvas.width = 128; // 設定畫布寬度
  canvas.height = 128; // 設定畫布高度
  const context = canvas.getContext("2d"); // 取得 2D 繪圖上下文

  context.fillStyle = "#f4c432"; // 填滿安全黃色底色
  context.fillRect(0, 0, 128, 128); // 繪製完整黃色背景

  context.strokeStyle = "#252c30"; // 設定斜條紋顏色為深炭黑
  context.lineWidth = 22; // 設定斜條紋線寬
  for (let offset = -128; offset < 256; offset += 42) { // 沿水平方向間隔繪製斜線
    context.beginPath(); // 開始新路徑
    context.moveTo(offset, 0); // 設定斜線起點
    context.lineTo(offset - 128, 128); // 設定斜線終點
    context.stroke(); // 描繪斜條紋
  } // 結束斜紋繪製迴圈

  const texture = new THREE.CanvasTexture(canvas); // 轉換為 Three.js 紋理
  texture.colorSpace = THREE.SRGBColorSpace; // 設定 sRGB 色彩空間
  texture.wrapS = THREE.RepeatWrapping; // 啟用水平重複平鋪
  texture.wrapT = THREE.RepeatWrapping; // 啟用垂直重複平鋪
  texture.repeat.set(2, 1); // 設定斜條紋重複次數
  return texture; // 回傳黃黑斜紋貼圖
} // 結束 createStripeTexture 函式

function addIsland(centerX, islandIndex, stripeTexture) { // 建立單座方形平台、樹木、長椅與路燈
  const sideMaterial = new THREE.MeshStandardMaterial({ map: stripeTexture, roughness: 0.72 }); // 建立黃黑斜紋側面材質
  const topMaterial = new THREE.MeshStandardMaterial({ color: islandIndex === 1 ? 0xf2eee1 : 0xe9e5d7, roughness: 0.88 }); // 依平台位置設定微調底色

  const base = new THREE.Mesh( // 建立平台主方塊
    new THREE.BoxGeometry(islandSize, 0.7, islandSize), // 設定平台方塊尺寸
    [sideMaterial, sideMaterial, topMaterial, sideMaterial, sideMaterial, sideMaterial] // 四側面與底面套用黃黑斜紋，頂面套用表面色
  ); // 結束方塊建立
  base.position.set(centerX, 0.32, 0); // 設定平台中心座標
  base.castShadow = true; // 啟用平台投射陰影
  base.receiveShadow = true; // 啟用平台接收陰影
  scene.add(base); // 將平台主方塊加入場景

  const deck = new THREE.Mesh(new THREE.BoxGeometry(islandSize - 0.12, 0.16, islandSize - 0.12), sharedAssets.deckTopMat); // 建立上層行走表面方塊
  deck.position.set(centerX, 0.75, 0); // 設定行走表面高度
  deck.castShadow = true; // 啟用表面投射陰影
  deck.receiveShadow = true; // 啟用表面接收陰影
  deck.userData.islandIndex = islandIndex; // 記錄平台索引供點擊路徑規劃使用
  deck.userData.walkingHeight = deckHeight; // 記錄玩家在此平台行走時的腳底高度
  scene.add(deck); // 將行走表面加入場景
  walkableSurfaces.push(deck); // 加入玩家可點擊的行走表面清單

  addIslandTrim(centerX); // 為平台加上邊框飾條

  if (islandIndex === 0) { // 第一座平台：放置兩棵綠色低多邊形樹
    addTree(centerX - 1.42, -1.35, false); // 左後方綠樹
    addTree(centerX + 1.5, 1.43, false); // 右前方綠樹
  } else if (islandIndex === 1) { // 中央平台：放置一棵綠樹與一棵紫色低多邊形樹
    addTree(centerX - 1.48, 1.38, false); // 後方綠樹
    addTree(centerX + 1.5, -1.42, true); // 前方紫樹
  } else { // 第三座平台：放置一棵綠樹與一棵紫色低多邊形樹
    addTree(centerX + 1.43, 1.38, false); // 後方綠樹
    addTree(centerX - 1.46, -1.4, true); // 前方紫樹
  } // 結束平台樹木配置

  addBench(centerX - 0.2, 1.35, -0.1); // 在平台上放置長椅
  addLamp(centerX + 1.55, -0.9); // 在平台上放置路燈
} // 結束 addIsland 函式

function addIslandTrim(centerX) { // 建立平台邊緣細框
  const trim = new THREE.Mesh(new THREE.BoxGeometry(islandSize + 0.04, 0.08, islandSize + 0.04), sharedAssets.trimMat); // 建立包圍平台邊緣的方塊
  trim.position.set(centerX, 0.72, 0); // 設定邊框位置
  trim.castShadow = true; // 啟用邊框投射陰影
  scene.add(trim); // 將邊框加入場景
} // 結束 addIslandTrim 函式

function addTree(x, z, purple) { // 建立低多邊形樹：圓柱樹幹 + 三顆大小不同的綠/紫多面體球
  const tree = new THREE.Group(); // 建立樹木群組
  tree.position.set(x, deckHeight, z); // 將樹木放在平台表面

  const trunk = new THREE.Mesh(sharedAssets.trunkGeo, sharedAssets.trunkMat); // 建立圓柱樹幹
  trunk.position.y = 0.65; // 將樹幹底部對齊地面
  trunk.castShadow = true; // 啟用樹幹投射陰影
  tree.add(trunk); // 將樹幹加入樹木群組

  const mats = purple ? sharedAssets.purpleCrownMats : sharedAssets.greenCrownMats; // 選用紫色或綠色樹冠材質組
  const crownParts = [ // 定義三顆大小不同的多面體球參數
    { y: 1.55, radius: 0.62, mat: mats[0] }, // 最大顆球體
    { y: 2.18, radius: 0.5, mat: mats[1] }, // 中等大小球體
    { y: 2.72, radius: 0.37, mat: mats[2] } // 較小顆頂部球體
  ]; // 結束樹冠規格定義

  crownParts.forEach((part, index) => { // 逐一建立三顆多面體球
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(part.radius, 1), part.mat); // 建立低多邊形球體
    crown.position.set(index % 2 === 0 ? 0 : 0.08, part.y, index % 2 === 0 ? 0 : -0.04); // 微調球體位置增加自然感
    crown.castShadow = true; // 啟用樹冠投射柔和陰影
    tree.add(crown); // 將樹冠加入樹木群組
  }); // 結束樹冠建立迴圈

  scene.add(tree); // 將整棵樹加入場景
} // 結束 addTree 函式

function addBench(x, z, rotation) { // 建立低多邊形長椅（方塊座面、靠背與圓柱椅腳）
  const bench = new THREE.Group(); // 建立長椅群組
  bench.position.set(x, deckHeight, z); // 設定長椅在平台上的位置
  bench.rotation.y = rotation; // 設定長椅旋轉角度

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.13, 0.38), sharedAssets.benchWoodMat); // 建立座面方塊
  seat.position.y = 0.47; // 設定座面高度
  seat.castShadow = true; // 啟用座面投射陰影
  bench.add(seat); // 加入長椅群組

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 0.11), sharedAssets.benchWoodMat); // 建立椅背方塊
  back.position.set(0, 0.76, -0.16); // 設定椅背位置
  back.castShadow = true; // 啟用椅背投射陰影
  bench.add(back); // 加入長椅群組

  [-0.43, 0.43].forEach((legX) => { // 建立左右兩側圓柱椅腳
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.45, 6), sharedAssets.benchDarkMat); // 建立圓柱椅腳
    leg.position.set(legX, 0.22, 0); // 設定椅腳位置
    leg.castShadow = true; // 啟用椅腳投射陰影
    bench.add(leg); // 加入長椅群組
  }); // 結束椅腳建立迴圈

  scene.add(bench); // 將長椅加入場景
} // 結束 addBench 函式

function addLamp(x, z) { // 建立低多邊形路燈（圓柱燈桿、球形燈罩與微弱暖光）
  const lamp = new THREE.Group(); // 建立路燈群組
  lamp.position.set(x, deckHeight, z); // 設定路燈位置

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 2.2, 8), sharedAssets.lampMetalMat); // 建立圓柱燈桿
  post.position.y = 1.1; // 設定燈桿中心高度
  post.castShadow = true; // 啟用燈桿投射陰影
  lamp.add(post); // 加入路燈群組

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), sharedAssets.lampBulbMat); // 建立球形燈罩
  cap.position.y = 2.25; // 設定燈罩高度
  cap.castShadow = true; // 啟用燈罩投射陰影
  lamp.add(cap); // 加入路燈群組

  const glow = new THREE.PointLight(0xffd690, 0.38, 4.5); // 建立微弱暖色點光源
  glow.position.y = 2.15; // 設定點光源位置
  lamp.add(glow); // 加入路燈群組

  scene.add(lamp); // 將路燈加入場景
} // 結束 addLamp 函式

function addBridges() { // 建立連接平台的橋面與黃色欄杆
  for (let index = 0; index < islandCenters.length - 1; index += 1) { // 依序在相鄰平台間建立橋樑
    const centerX = (islandCenters[index] + islandCenters[index + 1]) / 2; // 計算橋樑中心 X 座標
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 1.28), sharedAssets.bridgeDeckMat); // 建立橋面方塊
    bridge.position.set(centerX, 0.87, 0); // 設定橋面高度與位置
    bridge.castShadow = true; // 啟用橋面投射陰影
    bridge.receiveShadow = true; // 啟用橋面接收陰影
    bridge.userData.bridgeIndex = index; // 記錄橋樑索引供跨平台路徑規劃使用
    bridge.userData.walkingHeight = 0.95; // 記錄橋面表面高度
    scene.add(bridge); // 將橋面加入場景
    walkableSurfaces.push(bridge); // 加入玩家可點擊的行走表面清單

    [-0.59, 0.59].forEach((sideZ) => { // 在橋面前後兩側建立黃色欄杆
      addBar( // 建立水平黃色扶手
        scene, // 目標場景
        new THREE.Vector3(centerX - 0.5, 1.55, sideZ), // 扶手起點
        new THREE.Vector3(centerX + 0.5, 1.55, sideZ), // 扶手終點
        0.055, // 扶手半徑
        sharedAssets.bridgeRailMat // 黃色欄杆材質
      ); // 結束扶手建立
      [-0.5, 0.5].forEach((endX) => { // 在欄杆兩端建立垂直支柱
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.68, 7), sharedAssets.bridgeRailMat); // 建立圓柱支柱
        post.position.set(centerX + endX, 1.22, sideZ); // 設定支柱位置
        post.castShadow = true; // 啟用支柱投射陰影
        scene.add(post); // 將支柱加入場景
      }); // 結束支柱建立迴圈
    }); // 結束兩側欄杆建立迴圈
  } // 結束橋樑迴圈
} // 結束 addBridges 函式

function addPeople() { // 建立可跨平台與跨橋移動的散步者與單車騎士
  const walkPath = [ // 走路路線：通過兩座橋（z = 0）在三座平台間來回走動
    { x: -6.8, z: 0.25 }, // 左平台步道起點
    { x: -3.1, z: 0.0 }, // 左橋入口
    { x: 0.0, z: 0.0 }, // 中央平台橋中央
    { x: 3.1, z: 0.0 }, // 右橋出口
    { x: 6.8, z: -0.25 }, // 右平台終點
    { x: 3.1, z: 0.0 }, // 折返經右橋
    { x: 0.0, z: 0.0 }, // 折返經中央平台
    { x: -3.1, z: 0.0 } // 折返經左橋
  ]; // 結束 walkPath 定義

  const bikePath = [ // 騎車路線：沿橋樑與平台步道來回騎行
    { x: 6.9, z: 0.22 }, // 右平台起點
    { x: 3.1, z: 0.0 }, // 右橋
    { x: 0.0, z: 0.0 }, // 中央平台
    { x: -3.1, z: 0.0 }, // 左橋
    { x: -6.9, z: -0.22 }, // 左平台終點
    { x: -3.1, z: 0.0 }, // 折返經左橋
    { x: 0.0, z: 0.0 }, // 折返經中央平台
    { x: 3.1, z: 0.0 } // 折返經右橋
  ]; // 結束 bikePath 定義

  const characterOne = createCustomCharacter({ shirtColor: 0x397d91, hairColor: 0x493326, hasHat: true, hasBackpack: true }); // 建立戴帽背背包的藍綠上衣角色
  animatedPeople.push({ group: characterOne, route: walkPath, speed: 0.92, index: 0, progress: 0 }); // 將第一位客製角色加入動畫路線

  const characterTwo = createCustomCharacter({ shirtColor: 0xc87956, hairColor: 0x382820, hasBackpack: true }); // 建立背著背包的陶土色上衣角色
  animatedPeople.push({ group: characterTwo, route: walkPath, speed: 0.78, index: 4, progress: 0.35 }); // 將第二位客製角色加入動畫路線

  const characterThree = createCustomCharacter({ shirtColor: 0x7867a8, hairColor: 0x493326, hasHat: true, hasPet: true }); // 建立帶著小狗的紫色上衣角色
  animatedPeople.push({ group: characterThree, route: walkPath, speed: 0.86, index: 2, progress: 0.55 }); // 將帶寵物角色加入動畫路線

  const cyclistOne = createCyclist(0x4777b4); // 建立藍色上衣單車騎士
  animatedPeople.push({ group: cyclistOne, route: bikePath, speed: 1.65, index: 0, progress: 0.15 }); // 加入動畫清單

  const cyclistTwo = createCyclist(0xd05d58); // 建立紅色上衣單車騎士
  animatedPeople.push({ group: cyclistTwo, route: bikePath, speed: 1.4, index: 4, progress: 0.5 }); // 加入動畫清單
} // 結束 addPeople 函式

function createWalker(shirtColor) { // 建立散步行人並回傳可供肢體擺動的關節參考
  const person = new THREE.Group(); // 建立行人群組
  person.userData.groundY = deckHeight - 0.44; // 設定行人腳底貼齊平台表面
  person.userData.isWalker = true; // 標記為散步者

  const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.9 }); // 建立上衣材質

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 7), shirt); // 建立上半身圓柱
  torso.position.y = 1.15; // 設定上半身高度
  torso.castShadow = true; // 啟用上半身投射陰影
  person.add(torso); // 加入行人群組

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 1), sharedAssets.skinMat); // 建立低多邊形頭部
  head.position.y = 1.57; // 設定頭部高度
  head.castShadow = true; // 啟用頭部投射陰影
  person.add(head); // 加入行人群組

  const legs = []; // 保存左右腿群組以便擺動
  [-0.12, 0.12].forEach((offsetX) => { // 建立左右腿與鞋子的 Pivot 群組（以髖部為旋轉中心）
    const legPivot = new THREE.Group(); // 建立腿部旋轉中心
    legPivot.position.set(offsetX, 0.9, 0); // 將旋轉中心設在髖部高度

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.48, 6), sharedAssets.trousersMat); // 建立腿部圓柱
    leg.position.set(0, -0.23, 0); // 相對髖部向下延伸
    leg.castShadow = true; // 啟用腿部投射陰影
    legPivot.add(leg); // 加入腿部旋轉群組

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.23), sharedAssets.trousersMat); // 建立鞋子方塊
    shoe.position.set(0, -0.46, 0.035); // 放在腿部底端略偏前方
    shoe.castShadow = true; // 啟用鞋子投射陰影
    legPivot.add(shoe); // 加入腿部旋轉群組

    person.add(legPivot); // 將腿部群組加入行人
    legs.push(legPivot); // 存入陣列供動畫擺動
  }); // 結束腿部建立迴圈

  const arms = []; // 保存左右手群組以便擺動
  [-0.25, 0.25].forEach((offsetX) => { // 建立左右手臂的 Pivot 群組（以肩膀為旋轉中心）
    const armPivot = new THREE.Group(); // 建立手臂旋轉中心
    armPivot.position.set(offsetX, 1.36, 0); // 將旋轉中心設在肩膀高度

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.47, 6), shirt); // 建立手臂圓柱
    arm.position.set(0, -0.22, 0); // 相對肩膀向下延伸
    arm.rotation.z = offsetX < 0 ? -0.1 : 0.1; // 讓手臂自然微向外張
    arm.castShadow = true; // 啟用手臂投射陰影
    armPivot.add(arm); // 加入手臂旋轉群組

    person.add(armPivot); // 將手臂群組加入行人
    arms.push(armPivot); // 存入陣列供動畫擺動
  }); // 結束手臂建立迴圈

  person.userData.legs = legs; // 保存腿部群組參考
  person.userData.arms = arms; // 保存手臂群組參考

  scene.add(person); // 將行人加入場景
  return person; // 回傳行人群組
} // 結束 createWalker 函式

function createCustomCharacter(options = {}) { // 依選項建立具有關節動畫的 Q 版低多邊形人物
  const shirtColor = options.shirtColor === undefined ? 0x397d91 : options.shirtColor; // 取得上衣顏色或使用預設藍綠色
  const hairColor = options.hairColor === undefined ? 0x493326 : options.hairColor; // 取得頭髮顏色或使用預設深棕色
  const hasHat = Boolean(options.hasHat); // 取得是否配戴帽子的設定
  const hasBackpack = Boolean(options.hasBackpack); // 取得是否背著背包的設定
  const hasPet = Boolean(options.hasPet); // 取得是否帶著寵物的設定
  const character = new THREE.Group(); // 建立可沿步道路線移動的人物根群組
  character.userData.groundY = deckHeight; // 將人物根部定位在平台表面
  character.userData.characterJoints = { arms: [], legs: [] }; // 保存肩肘與髖膝關節供動畫更新
  character.userData.options = { shirtColor, hairColor, hasHat, hasBackpack, hasPet }; // 保存人物外觀選項以供檢查與擴充
  const shirtMaterial = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.88 }); // 建立角色上衣材質
  const hairMaterial = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.92, flatShading: true }); // 建立低多邊形頭髮材質
  const skinMaterial = sharedAssets.skinMat; // 重用場景共用膚色材質
  const trouserMaterial = sharedAssets.trousersMat; // 重用場景共用長褲材質
  const torso = createCapsuleSegment(0.31, 0.75, shirtMaterial); // 建立長度比例適合 Q 版角色的膠囊軀幹
  torso.position.y = 1.455; // 將軀幹膠囊中心對齊髖部與肩膀之間
  character.add(torso); // 將軀幹加入人物根群組
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), skinMaterial); // 使用低面數球體建立較大的 Q 版頭部
  head.position.set(0, 2.22, 0); // 將頭部放在軀幹上方
  head.castShadow = true; // 啟用頭部投射陰影
  character.add(head); // 將頭部加入人物根群組
  const hair = new THREE.Mesh(new THREE.IcosahedronGeometry(0.47, 0), hairMaterial); // 建立低多邊形圓頂髮塊
  hair.position.set(0, 2.62, -0.035); // 將髮塊放在頭頂並稍微向後
  hair.scale.set(1, 0.43, 1); // 壓低髮塊形成自然的頭髮輪廓
  hair.castShadow = true; // 啟用髮塊投射陰影
  character.add(hair); // 將頭髮加入人物根群組
  const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x27323a, roughness: 0.8 }); // 建立深色眼睛材質
  [-0.15, 0.15].forEach((eyeX) => { // 在臉部前方建立左右眼睛
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), eyeMaterial); // 建立低面數小眼睛
    eye.position.set(eyeX, 2.23, 0.405); // 將眼睛放在頭部前側
    eye.castShadow = true; // 啟用眼睛投射陰影
    character.add(eye); // 將眼睛加入人物根群組
  }); // 結束眼睛建立迴圈
  if (hasHat) { // 依選項在頭頂建立低多邊形帽子
    const hatMaterial = new THREE.MeshStandardMaterial({ color: options.hatColor === undefined ? 0xd9ad4b : options.hatColor, roughness: 0.82, flatShading: true }); // 建立帽子材質
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.49, 0.49, 0.075, 8), hatMaterial); // 建立帽沿圓柱
    brim.position.y = 2.69; // 將帽沿放在頭頂
    brim.castShadow = true; // 啟用帽沿投射陰影
    character.add(brim); // 將帽沿加入人物根群組
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), hatMaterial); // 建立低多邊形圓頂帽冠
    crown.position.y = 2.87; // 將帽冠放在帽沿上方
    crown.scale.y = 0.72; // 將帽冠調整為扁圓帽形
    crown.castShadow = true; // 啟用帽冠投射陰影
    character.add(crown); // 將帽冠加入人物根群組
  } // 結束帽子建立條件
  if (hasBackpack) { // 依選項在軀幹背面建立背包
    const backpackMaterial = new THREE.MeshStandardMaterial({ color: options.backpackColor === undefined ? 0x815e43 : options.backpackColor, roughness: 0.9 }); // 建立背包布料材質
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.24), backpackMaterial); // 建立低多邊形方塊背包
    backpack.position.set(0, 1.2, -0.34); // 將背包固定在軀幹背面
    backpack.castShadow = true; // 啟用背包投射陰影
    character.add(backpack); // 將背包加入人物根群組
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.06), backpackMaterial); // 建立背包正面小口袋
    pocket.position.set(0, 1.08, -0.49); // 將口袋放在背包後側外緣
    pocket.castShadow = true; // 啟用口袋投射陰影
    character.add(pocket); // 將口袋加入人物根群組
  } // 結束背包建立條件
  const armSpecs = [{ side: -1, phase: 0 }, { side: 1, phase: Math.PI }]; // 設定左右手臂的鏡像關節與步態相位
  armSpecs.forEach((spec) => { // 建立肩關節、大臂、肘關節與小臂層級
    const shoulder = new THREE.Group(); // 建立肩關節 Pivot 群組
    shoulder.position.set(spec.side * 0.35, 1.62, 0); // 將肩關節定位在軀幹兩側
    const upperArm = createCapsuleSegment(0.105, 0.36, shirtMaterial); // 建立圓潤的大臂膠囊
    upperArm.rotation.z = spec.side * -0.08; // 讓大臂自然稍微向外
    shoulder.add(upperArm); // 將大臂設為肩關節子物件
    const elbow = new THREE.Group(); // 建立小臂的肘關節 Pivot 群組
    elbow.position.y = -0.36; // 將肘關節放在大臂末端
    const lowerArm = createCapsuleSegment(0.085, 0.33, shirtMaterial); // 建立圓潤的小臂膠囊
    elbow.add(lowerArm); // 將小臂設為肘關節子物件
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), skinMaterial); // 建立簡化手掌球體
    hand.position.y = -0.35; // 將手掌接在小臂末端
    hand.castShadow = true; // 啟用手掌投射陰影
    elbow.add(hand); // 將手掌加入肘關節群組
    shoulder.add(elbow); // 將肘關節與小臂設為肩關節子層級
    character.add(shoulder); // 將肩關節加入人物根群組
    character.userData.characterJoints.arms.push({ shoulder, elbow, phase: spec.phase }); // 保存肩肘關節供步態動畫使用
  }); // 結束雙臂關節建立迴圈
  const legSpecs = [{ side: -1, phase: 0 }, { side: 1, phase: Math.PI }]; // 設定左右腿的鏡像關節與步態相位
  legSpecs.forEach((spec) => { // 建立髖關節、大腿、膝關節與小腿層級
    const hip = new THREE.Group(); // 建立髖關節 Pivot 群組
    hip.position.set(spec.side * 0.15, 0.5, 0); // 將髖關節定位在軀幹底部
    const thigh = createCapsuleSegment(0.105, 0.23, trouserMaterial); // 建立圓潤的大腿膠囊
    hip.add(thigh); // 將大腿設為髖關節子物件
    const knee = new THREE.Group(); // 建立小腿的膝關節 Pivot 群組
    knee.position.y = -0.23; // 將膝關節放在大腿末端
    const lowerLeg = createCapsuleSegment(0.085, 0.22, trouserMaterial); // 建立圓潤的小腿膠囊
    knee.add(lowerLeg); // 將小腿設為膝關節子物件
    const shoeMaterial = new THREE.MeshStandardMaterial({ color: 0x394550, roughness: 0.86 }); // 建立深色鞋子材質
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), shoeMaterial); // 建立低多邊形鞋子
    shoe.position.set(0, -0.23, 0.08); // 將鞋子放在小腿末端並朝人物前方
    shoe.castShadow = true; // 啟用鞋子投射陰影
    knee.add(shoe); // 將鞋子加入膝關節群組
    hip.add(knee); // 將膝關節與小腿設為髖關節子層級
    character.add(hip); // 將髖關節加入人物根群組
    character.userData.characterJoints.legs.push({ hip, knee, phase: spec.phase }); // 保存髖膝關節供步態動畫使用
  }); // 結束雙腿關節建立迴圈
  if (hasPet) { // 依選項建立會跟隨人物移動的低多邊形小狗
    const pet = createCompanionPet(options.petColor); // 建立角色身旁的低多邊形寵物
    pet.position.set(0.66, 0.02, 0.12); // 將寵物放在人物側邊並略微向前
    character.add(pet); // 將寵物附加到人物根群組以同步移動
    character.userData.pet = pet; // 保存寵物參考供動畫更新
  } // 結束寵物建立條件
  character.userData.isCustomCharacter = true; // 標記此群組使用客製關節動畫
  scene.add(character); // 將客製角色加入 Three.js 場景
  return character; // 回傳已建立完成的人物群組
} // 結束 createCustomCharacter 函式

function createCapsuleSegment(radius, length, material) { // 以圓柱與球形封口建立相容性膠囊肢體
  const capsule = new THREE.Group(); // 建立可掛在關節上的膠囊群組
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 7), material); // 建立膠囊中段圓柱
  cylinder.position.y = -length / 2; // 將圓柱中心放在關節下方
  cylinder.castShadow = true; // 啟用圓柱投射陰影
  capsule.add(cylinder); // 將圓柱中段加入膠囊群組
  const capGeometry = new THREE.SphereGeometry(radius, 7, 5); // 建立圓潤封口球體幾何
  const upperCap = new THREE.Mesh(capGeometry, material); // 建立膠囊上端封口
  upperCap.position.y = 0; // 將上端封口對齊關節位置
  upperCap.castShadow = true; // 啟用上端封口投射陰影
  capsule.add(upperCap); // 將上端封口加入膠囊群組
  const lowerCap = new THREE.Mesh(capGeometry, material); // 建立膠囊下端封口
  lowerCap.position.y = -length; // 將下端封口放在圓柱末端
  lowerCap.castShadow = true; // 啟用下端封口投射陰影
  capsule.add(lowerCap); // 將下端封口加入膠囊群組
  return capsule; // 回傳完成的圓柱加球形封口膠囊
} // 結束膠囊肢體建立函式

function createCompanionPet(petColor) { // 建立由多面球體與短圓柱組成的小狗
  const pet = new THREE.Group(); // 建立可附加到人物身旁的寵物群組
  const coatMaterial = new THREE.MeshStandardMaterial({ color: petColor === undefined ? 0xc99a62 : petColor, roughness: 0.92, flatShading: true }); // 建立低多邊形毛色材質
  const darkMaterial = new THREE.MeshStandardMaterial({ color: 0x594334, roughness: 0.9 }); // 建立深色耳朵與鼻子材質
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), coatMaterial); // 建立小狗低多邊形身體
  body.position.set(0, 0.27, 0); // 將身體放在寵物群組中央
  body.scale.set(0.82, 0.72, 1.25); // 將球體拉長成小狗身形
  body.castShadow = true; // 啟用小狗身體投射陰影
  pet.add(body); // 將身體加入寵物群組
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), coatMaterial); // 建立小狗低多邊形頭部
  head.position.set(0, 0.43, 0.25); // 將頭部放在身體前端
  head.castShadow = true; // 啟用小狗頭部投射陰影
  pet.add(head); // 將頭部加入寵物群組
  [-0.11, 0.11].forEach((earX) => { // 建立小狗左右兩側的垂耳
    const ear = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), darkMaterial); // 建立低多邊形耳朵
    ear.position.set(earX, 0.49, 0.22); // 將耳朵放在頭部兩側
    ear.scale.set(0.72, 1.35, 0.72); // 將耳朵拉長成垂耳形狀
    ear.castShadow = true; // 啟用耳朵投射陰影
    pet.add(ear); // 將耳朵加入寵物群組
  }); // 結束寵物耳朵建立迴圈
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), darkMaterial); // 建立小狗圓形鼻子
  nose.position.set(0, 0.4, 0.405); // 將鼻子放在頭部前端
  nose.castShadow = true; // 啟用鼻子投射陰影
  pet.add(nose); // 將鼻子加入寵物群組
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x9c7048, roughness: 0.9 }); // 建立寵物四肢材質
  [-0.14, 0.14].forEach((legX) => { // 建立小狗左右兩側的前後短腿
    [-0.14, 0.14].forEach((legZ) => { // 依序建立前腿與後腿
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.2, 5), legMaterial); // 建立短圓柱狗腿
      leg.position.set(legX, 0.1, legZ); // 將狗腿放在身體下方
      leg.castShadow = true; // 啟用狗腿投射陰影
      pet.add(leg); // 將狗腿加入寵物群組
    }); // 結束前後腿建立迴圈
  }); // 結束左右狗腿建立迴圈
  const tail = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 0), coatMaterial); // 建立小狗短尾巴球體
  tail.position.set(0, 0.36, -0.3); // 將尾巴放在身體後端
  tail.castShadow = true; // 啟用尾巴投射陰影
  pet.add(tail); // 將尾巴加入寵物群組
  return pet; // 回傳可跟隨人物移動的小狗
} // 結束低多邊形寵物建立函式

function setupPlayerCharacter() { // 建立預設玩家角色並加入場景動畫清單
  const defaultOptions = { shirtColor: "#397d91", hairColor: "#493326", hasHat: false, hasBackpack: false, hasPet: false }; // 設定玩家角色的初始外觀
  playerCharacter = createCustomCharacter(defaultOptions); // 建立可由玩家自訂的 Q 版人物
  playerCharacter.position.set(islandCenters[1] + 0.9, deckHeight, 0.85); // 將玩家放在中央浮島步道
  playerCharacter.userData.isPlayer = true; // 標記此角色由玩家直接控制
  playerCharacter.userData.currentGroundY = deckHeight; // 保存玩家目前所在表面的高度
  playerCharacter.userData.moveTarget = null; // 初始化玩家尚未指定移動目的地
  playerCharacter.userData.nickname = "玩家"; // 設定預設顯示暱稱
  playerCharacter.add(createPlayerNameTag(playerCharacter.userData.nickname)); // 在角色頭頂顯示玩家暱稱
  playerEntry = { group: playerCharacter, route: [], speed: 1.65, index: 0, progress: 0 }; // 建立玩家動畫清單項目
  animatedPeople.push(playerEntry); // 將玩家加入既有動畫更新迴圈
  const markerMaterial = new THREE.MeshStandardMaterial({ color: 0xffd84d, emissive: 0x9f6b08, emissiveIntensity: 0.4, roughness: 0.6 }); // 建立目的地標記材質
  destinationMarker = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 20), markerMaterial); // 建立環形目的地指示標記
  destinationMarker.rotation.x = Math.PI / 2; // 將目的地環形標記轉為水平
  destinationMarker.visible = false; // 初始時隱藏尚未使用的目的地標記
  destinationMarker.castShadow = true; // 啟用目的地標記投射陰影
  scene.add(destinationMarker); // 將目的地標記加入場景
} // 結束玩家角色初始化

function setupPlayerControls() { // 綁定玩家設定表單與場景點擊移動操作
  const form = document.getElementById("player-form"); // 取得玩家外觀設定表單
  playerStatusElement = document.getElementById("player-status"); // 取得顯示玩家操作狀態的文字元素
  form.addEventListener("submit", handlePlayerSettingsSubmit); // 在送出表單時套用玩家設定
  renderer.domElement.addEventListener("pointerdown", handlePlayerPointerDown); // 在場景畫布偵測玩家目的地點擊
} // 結束玩家控制事件設定

function setupStampStations() { // 在三座平台與橋樑周邊建立五個集章處
  const definitions = [ // 設定五個集章點的編號、名稱、位置與地點說明
    { id: 1, name: "松風入口", description: "走進西側浮島的松林步道，收下第一枚旅程印記。", x: -6.85, z: 1.82, islandIndex: 0, surfaceY: 0.842, walkingHeight: deckHeight }, // 設定西側浮島集章點
    { id: 2, name: "雲杉小徑", description: "在中央浮島的綠蔭旁稍作停留，欣賞水面微光。", x: -0.55, z: -1.75, islandIndex: 1, surfaceY: 0.842, walkingHeight: deckHeight }, // 設定中央浮島集章點
    { id: 3, name: "紫樹花園", description: "來到東側花園與紫色樹冠合影，完成島嶼漫遊。", x: 4.12, z: 1.82, islandIndex: 2, surfaceY: 0.842, walkingHeight: deckHeight }, // 設定東側浮島集章點
    { id: 4, name: "西橋漫步", description: "沿著黃色欄杆走過西側木橋，感受浮島之間的連結。", x: -2.6, z: 0, bridgeIndex: 0, surfaceY: 0.962, walkingHeight: 0.95 }, // 設定西側橋樑集章點
    { id: 5, name: "東橋微風", description: "在東側橋心迎著微風，為這趟旅程畫下句點。", x: 2.6, z: 0, bridgeIndex: 1, surfaceY: 0.962, walkingHeight: 0.95 } // 設定東側橋樑集章點
  ]; // 結束集章處資料設定
  stampStations = definitions.map((definition) => { // 依資料建立可互動的 3D 圓圈
    const circleMaterial = new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0x71300b, emissiveIntensity: 0.35, roughness: 0.62 }); // 建立未完成時的橘色圓圈材質
    const circle = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 7, 36), circleMaterial); // 建立貼合地面的環形集章標記
    circle.position.set(definition.x, definition.surfaceY, definition.z); // 將圓圈貼合平台或橋面表面
    circle.rotation.x = Math.PI / 2; // 將圓環旋轉為水平地面方向
    circle.castShadow = true; // 啟用圓圈投射陰影
    circle.receiveShadow = true; // 啟用圓圈接收陰影
    scene.add(circle); // 將 3D 集章圓圈加入場景
    return { ...definition, position: new THREE.Vector3(definition.x, definition.surfaceY, definition.z), circle, radius: 0.62, completed: false, pulseStart: null }; // 回傳包含圓圈與蓋章狀態的集章資料
  }); // 結束集章圓圈建立
  activeStampId = null; // 初始隱藏地點說明直到玩家選擇或完成集章
  stampsCompleteNotified = false; // 重設全部集章完成提示狀態
} // 結束五個集章處建立

function getStampLocations() { // 回傳供 p5.js 投影與繪製的集章處世界座標
  return stampStations.map((station) => ({ id: station.id, name: station.name, description: station.description, x: station.x, y: station.surfaceY, z: station.z, completed: station.completed })); // 回傳不含 Three.js 幾何體的集章處資料
} // 結束集章處資料讀取

function getStampUiState() { // 回傳供 p5.js 面板使用的進度與說明資料
  const completed = stampStations.filter((station) => station.completed).length; // 計算目前已完成的集章數量
  const activeStation = stampStations.find((station) => station.id === activeStampId); // 取得目前選取或完成的地點
  return { completed, total: stampStations.length, allComplete: completed === stampStations.length, description: activeStation ? activeStation.description : "", activeName: activeStation ? activeStation.name : "", feedback: performance.now() < stampFeedbackUntil ? stampFeedbackText : "" }; // 回傳集章面板所需的狀態
} // 結束集章面板資料讀取

function clearActiveStampDescription() { // 關閉 p5.js 畫面下方目前顯示的地點說明
  activeStampId = null; // 清除目前選取或已完成地點的編號
} // 結束地點說明卡關閉

function movePlayerToStamp(stationId) { // 設定玩家前往指定集章處並更新地點說明
  const station = stampStations.find((item) => item.id === stationId); // 依集章編號取得目的地資料
  if (!station || !playerCharacter) { // 確認目的地與玩家角色都已建立
    return; // 略過不存在的集章處或尚未初始化的玩家
  } // 結束目的地存在檢查
  const currentIsland = findNearestIslandIndex(playerCharacter.position.x); // 判斷玩家目前較接近的平台
  const targetIsland = station.bridgeIndex === undefined ? station.islandIndex : currentIsland <= station.bridgeIndex ? station.bridgeIndex : station.bridgeIndex + 1; // 選擇目的地平台或橋樑相鄰平台
  const target = { x: station.x, y: station.walkingHeight, z: station.z }; // 建立集章圓圈中心的玩家行走座標
  playerPath = createPlayerPath(playerCharacter.position, target, targetIsland); // 規劃經由平台與橋面前往集章處的路徑
  playerPathIndex = 0; // 從新路徑的第一個節點開始行走
  playerCharacter.userData.moveTarget = target; // 記錄目前選取的集章目的地
  activeStampId = station.id; // 更新畫面下方顯示的地點說明
  destinationMarker.position.set(target.x, target.y + 0.035, target.z); // 將玩家目的地標記移到集章圓圈上方
  destinationMarker.visible = true; // 顯示集章處移動目標
  playerStatusElement.textContent = "正在前往集章處「" + station.name + "」。"; // 提示玩家正在前往所選地點
} // 結束玩家前往集章處設定

function checkStampArrival(character) { // 檢查玩家是否進入任一集章圓圈的感應範圍
  stampStations.forEach((station) => { // 逐一檢查尚未完成的集章處
    if (station.completed) { // 若該處已經完成集章
      return; // 不重複觸發完成效果
    } // 結束集章重複檢查
    const distance = Math.hypot(character.position.x - station.x, character.position.z - station.z); // 計算玩家與圓圈中心的水平距離
    if (distance <= station.radius) { // 玩家進入橘色圓圈感應半徑時完成集章
      station.completed = true; // 標記該集章處已完成
      station.circle.material.color.setHex(0x2ecc71); // 將 3D 圓圈改為集章完成的綠色
      station.circle.material.emissive.setHex(0x14552f); // 加上低亮度綠色自發光
      station.pulseStart = clock.elapsedTime; // 啟動集章完成時的短暫圓圈彈跳動畫
      activeStampId = station.id; // 顯示已完成地點的說明文字
      stampFeedbackText = "已集章 #" + station.id + "・" + station.name + "！"; // 設定簡短蓋章成功提示
      stampFeedbackUntil = performance.now() + 2600; // 設定蓋章提示顯示時間
      playerStatusElement.textContent = stampFeedbackText; // 在玩家設定面板同步顯示蓋章結果
    } // 結束進入集章範圍處理
  }); // 結束集章處感應迴圈
  const completed = stampStations.filter((station) => station.completed).length; // 計算目前集章完成數量
  if (completed === stampStations.length && completed > 0 && !stampsCompleteNotified) { // 若五個集章處首次全部完成
    stampsCompleteNotified = true; // 記錄完成橫幅已觸發
    stampFeedbackText = "太棒了！五個集章處都已完成！"; // 顯示全部集滿的祝賀訊息
    stampFeedbackUntil = performance.now() + 5000; // 延長完成提示的顯示時間
  } // 結束全部集章完成檢查
} // 結束玩家進入集章範圍檢查

function handlePlayerSettingsSubmit(event) { // 讀取表單並套用玩家角色外觀與暱稱
  event.preventDefault(); // 避免送出表單造成頁面重新載入
  const options = { // 收集玩家選擇的角色外觀選項
    shirtColor: document.getElementById("player-shirt-color").value, // 讀取玩家上衣顏色
    hairColor: document.getElementById("player-hair-color").value, // 讀取玩家頭髮顏色
    hasHat: document.getElementById("player-hat").checked, // 讀取玩家是否戴帽子
    hasBackpack: document.getElementById("player-backpack").checked, // 讀取玩家是否背背包
    hasPet: document.getElementById("player-pet").checked // 讀取玩家是否攜帶寵物
  }; // 結束外觀選項收集
  const nicknameInput = document.getElementById("player-nickname"); // 取得玩家暱稱輸入欄位
  const nickname = nicknameInput.value.trim().slice(0, 16) || "玩家"; // 清理暱稱並提供空白輸入的預設值
  nicknameInput.value = nickname; // 將整理後的暱稱回填至輸入欄位
  replacePlayerCharacter(options, nickname); // 以最新外觀與暱稱重建玩家角色
  playerStatusElement.textContent = "角色設定已套用，點擊平台或橋面即可移動。"; // 回報設定套用結果與移動方式
} // 結束玩家設定表單處理

function replacePlayerCharacter(options, nickname) { // 更新玩家外觀並保留目前位置與行走路徑
  const previousCharacter = playerCharacter; // 保存舊玩家角色以便移除與釋放資源
  const previousPosition = previousCharacter.position.clone(); // 保存玩家目前世界座標
  const previousRotation = previousCharacter.rotation.clone(); // 保存玩家目前面向
  const replacement = createCustomCharacter(options); // 依新選項建立玩家角色
  replacement.position.copy(previousPosition); // 將新角色放回目前位置
  replacement.rotation.copy(previousRotation); // 保留目前角色面向
  replacement.userData.isPlayer = true; // 標記新角色仍由玩家控制
  replacement.userData.currentGroundY = previousCharacter.userData.currentGroundY; // 保留目前行走表面高度
  replacement.userData.moveTarget = previousCharacter.userData.moveTarget; // 保留目前點擊目的地
  replacement.userData.nickname = nickname; // 更新玩家暱稱資料
  replacement.add(createPlayerNameTag(nickname)); // 在新角色頭頂顯示更新後的暱稱
  scene.remove(previousCharacter); // 從場景移除舊玩家角色
  disposeCharacterTree(previousCharacter); // 釋放舊角色專屬的幾何體與材質
  playerCharacter = replacement; // 更新目前玩家角色參考
  playerEntry.group = replacement; // 將動畫清單指向新的玩家角色
} // 結束玩家角色外觀替換

function createPlayerNameTag(nickname) { // 建立面向攝影機顯示的玩家暱稱標籤
  const canvas = document.createElement("canvas"); // 建立繪製暱稱貼圖用的離屏畫布
  canvas.width = 256; // 設定暱稱貼圖寬度
  canvas.height = 64; // 設定暱稱貼圖高度
  const context = canvas.getContext("2d"); // 取得暱稱貼圖的 2D 繪圖環境
  context.fillStyle = "rgba(18, 42, 56, 0.88)"; // 設定深藍色半透明標籤底色
  context.beginPath(); // 開始繪製圓角標籤背景
  context.roundRect(8, 8, 240, 48, 18); // 繪製暱稱標籤圓角矩形
  context.fill(); // 填滿暱稱標籤背景
  context.fillStyle = "#f4fbff"; // 設定暱稱文字顏色
  context.font = "600 26px system-ui, sans-serif"; // 設定清晰的暱稱字型
  context.textAlign = "center"; // 將暱稱文字水平置中
  context.textBaseline = "middle"; // 將暱稱文字垂直置中
  context.fillText(nickname, 128, 33, 220); // 將玩家暱稱繪製到貼圖
  const texture = new THREE.CanvasTexture(canvas); // 將畫布轉換為 Three.js 貼圖
  texture.colorSpace = THREE.SRGBColorSpace; // 設定暱稱貼圖使用 sRGB 色彩空間
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }); // 建立始終面向鏡頭的透明標籤材質
  const nameTag = new THREE.Sprite(material); // 建立面向攝影機的暱稱精靈
  nameTag.position.set(0, 3.35, 0); // 將暱稱放在玩家頭頂上方
  nameTag.scale.set(1.35, 0.34, 1); // 設定標籤在 3D 場景中的顯示尺寸
  nameTag.renderOrder = 2; // 讓暱稱標籤在一般物件之後繪製
  return nameTag; // 回傳已建立的玩家暱稱標籤
} // 結束玩家暱稱標籤建立

function disposeCharacterTree(root) { // 釋放已替換玩家角色的專屬 GPU 資源
  const disposedMaterials = new Set(); // 記錄已釋放材質以避免重複處理
  root.traverse((object) => { // 遞迴檢查角色與其所有子物件
    if (object.geometry) { // 若物件包含獨立幾何體便釋放緩衝資源
      object.geometry.dispose(); // 釋放舊角色幾何體資源
    } // 結束幾何體釋放檢查
    if (!object.material) { // 若物件沒有材質則略過材質清理
      return; // 繼續處理其他角色子物件
    } // 結束材質存在檢查
    const materials = Array.isArray(object.material) ? object.material : [object.material]; // 將單一材質與材質陣列統一處理
    materials.forEach((material) => { // 逐一檢查角色材質
      if (material !== sharedAssets.skinMat && material !== sharedAssets.trousersMat && !disposedMaterials.has(material)) { // 保留共用材質並只釋放一次
        if (material.map) { // 若材質使用暱稱貼圖便一併釋放
          material.map.dispose(); // 釋放角色專屬 Canvas 貼圖
        } // 結束貼圖釋放檢查
        material.dispose(); // 釋放角色專屬材質
        disposedMaterials.add(material); // 記錄已釋放材質
      } // 結束專屬材質釋放處理
    }); // 結束材質清理迴圈
  }); // 結束角色資源遞迴檢查
} // 結束玩家角色資源釋放

function handlePlayerPointerDown(event) { // 依玩家在場景上的點擊設定移動目的地
  if (event.button !== 0 || cameraControlEnabled || !playerCharacter) { // 略過非左鍵、攝影機模式或角色未初始化的事件
    return; // 不處理無效的玩家移動輸入
  } // 結束點擊條件檢查
  const bounds = renderer.domElement.getBoundingClientRect(); // 取得 Three.js 畫布在視窗中的邊界
  const pointer = new THREE.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1); // 將滑鼠位置轉換為標準裝置座標
  const raycaster = new THREE.Raycaster(); // 建立從攝影機穿過滑鼠位置的射線
  raycaster.setFromCamera(pointer, camera); // 使用透視攝影機設定點擊射線
  const hits = raycaster.intersectObjects(walkableSurfaces, false); // 僅檢查平台與橋面的可行走區域
  if (hits.length === 0) { // 若點擊位置不在任何行走表面
    return; // 不設定水面或場景外的目的地
  } // 結束有效表面檢查
  const hit = hits[0]; // 取得滑鼠首先命中的行走表面
  const targetIslandIndex = hit.object.userData.islandIndex === undefined ? findNearestIslandIndex(hit.point.x) : hit.object.userData.islandIndex; // 決定點擊位置所屬的平台
  const target = { x: hit.point.x, y: hit.object.userData.walkingHeight, z: hit.point.z }; // 建立包含表面高度的世界座標目的地
  playerPath = createPlayerPath(playerCharacter.position, target, targetIslandIndex); // 規劃沿平台與橋面前往目的地的路徑
  playerPathIndex = 0; // 從新路徑的第一個節點開始移動
  playerCharacter.userData.moveTarget = target; // 記錄玩家最新設定的移動目的地
  destinationMarker.position.set(target.x, target.y + 0.035, target.z); // 將環形標記放在點擊位置上方
  destinationMarker.visible = true; // 顯示玩家點擊的目的地
  playerStatusElement.textContent = "正在前往指定地點，請再次點擊更改目的地。"; // 顯示玩家移動狀態
} // 結束玩家點擊移動處理

function findNearestIslandIndex(x) { // 依世界 X 座標判斷最近的浮島索引
  let nearestIndex = 0; // 預設最近平台為第一座浮島
  let nearestDistance = Infinity; // 初始化最近平台距離
  islandCenters.forEach((centerX, index) => { // 逐一比較每座平台中心
    const distance = Math.abs(centerX - x); // 計算點擊位置到平台中心的水平距離
    if (distance < nearestDistance) { // 若找到更近的平台
      nearestDistance = distance; // 更新最近平台距離
      nearestIndex = index; // 更新最近平台索引
    } // 結束最近平台更新
  }); // 結束平台距離比較
  return nearestIndex; // 回傳最近的平台索引
} // 結束最近浮島索引計算

function createPlayerPath(startPosition, target, targetIslandIndex) { // 規劃跨平台移動並沿橋面通行的路徑節點
  const startIslandIndex = findNearestIslandIndex(startPosition.x); // 判斷玩家目前所在的浮島
  const path = []; // 建立由多個世界座標組成的移動路徑
  const direction = Math.sign(targetIslandIndex - startIslandIndex); // 決定跨平台移動方向
  if (direction !== 0) { // 若目的地位於另一座浮島則加入橋樑通行節點
    for (let index = startIslandIndex; index !== targetIslandIndex; index += direction) { // 依平台順序逐橋建立路徑
      const nextIndex = index + direction; // 取得前方相鄰平台索引
      const bridgeCenter = (islandCenters[index] + islandCenters[nextIndex]) / 2; // 計算相鄰平台之間的橋心座標
      path.push({ x: islandCenters[index] + direction * (islandSize / 2 - 0.18), y: deckHeight, z: 0 }); // 走到目前平台的橋樑入口
      path.push({ x: bridgeCenter, y: 0.95, z: 0 }); // 沿橋面中心跨越水面
      path.push({ x: islandCenters[nextIndex] - direction * (islandSize / 2 - 0.18), y: deckHeight, z: 0 }); // 走上下一座平台
    } // 結束逐橋路徑節點建立
  } // 結束跨平台判斷
  path.push(target); // 將使用者點擊的位置設為最後目的地
  return path; // 回傳完整的安全移動路徑
} // 結束玩家路徑建立

function updatePlayerCharacter(entry, delta, elapsed) { // 逐影格沿路徑更新玩家角色位置與關節動畫
  const character = entry.group; // 取得目前玩家角色群組
  let isMoving = false; // 記錄玩家本影格是否正在移動
  while (playerPathIndex < playerPath.length) { // 逐一處理已抵達或尚未抵達的路徑節點
    const waypoint = playerPath[playerPathIndex]; // 取得目前要前往的路徑節點
    const deltaX = waypoint.x - character.position.x; // 計算前往節點的水平差距
    const deltaZ = waypoint.z - character.position.z; // 計算前往節點的深度差距
    const distance = Math.hypot(deltaX, deltaZ); // 計算角色到節點的地面距離
    if (distance < 0.035) { // 若已抵達目前節點
      character.position.set(waypoint.x, waypoint.y, waypoint.z); // 將角色精確放到節點座標
      character.userData.currentGroundY = waypoint.y; // 更新角色目前所在表面的高度
      playerPathIndex += 1; // 前往路徑中的下一個節點
      continue; // 繼續檢查下一節點是否也已抵達
    } // 結束路徑節點抵達檢查
    const distanceStep = Math.min(entry.speed * delta, distance); // 計算本影格可移動的最大距離
    const progress = distanceStep / distance; // 計算本影格沿目前路段的移動比例
    character.position.x += deltaX * progress; // 平滑更新玩家水平位置
    character.position.z += deltaZ * progress; // 平滑更新玩家深度位置
    character.userData.currentGroundY += (waypoint.y - character.userData.currentGroundY) * progress; // 隨路徑更新平台與橋面的高度
    character.rotation.y = Math.atan2(deltaX, deltaZ); // 讓角色面向目前前進方向
    isMoving = true; // 標記玩家正在移動
    break; // 每個影格只沿目前路段前進一次
  } // 結束玩家路徑更新迴圈
  animateCustomCharacter(character, elapsed, entry.speed, isMoving); // 更新玩家的四肢關節與步伐起伏
  if (!isMoving && playerPath.length > 0 && playerPathIndex >= playerPath.length) { // 若玩家已抵達最後目的地
    playerPath = []; // 清空已完成的路徑
    playerPathIndex = 0; // 重設路徑節點索引
    character.userData.moveTarget = null; // 清除已抵達的移動目的地
    playerStatusElement.textContent = "已抵達目的地：" + character.userData.nickname; // 顯示抵達完成狀態
  } // 結束目的地抵達處理
  checkStampArrival(character); // 檢查玩家是否進入集章處的圓圈範圍
} // 結束玩家角色動畫更新

function animateCustomCharacter(character, elapsed, speed, isMoving) { // 共用更新客製角色肩肘、髖膝與寵物動作
  const gait = elapsed * speed * 6.5; // 依角色移動速度計算步態相位
  const movement = isMoving ? 1 : 0; // 停止時將四肢擺動幅度歸零
  character.userData.characterJoints.arms.forEach((arm) => { // 逐一更新肩關節與肘關節
    const armPhase = gait + arm.phase; // 計算手臂步態相位
    arm.shoulder.rotation.x = -Math.sin(armPhase) * 0.58 * movement; // 讓大臂隨移動前後擺動
    arm.elbow.rotation.x = 0.12 + Math.max(0, Math.sin(armPhase + Math.PI / 2)) * 0.38 * movement; // 讓小臂產生自然次級彎曲
  }); // 結束手臂關節動畫
  character.userData.characterJoints.legs.forEach((leg) => { // 逐一更新髖關節與膝關節
    const legPhase = gait + leg.phase; // 計算腿部步態相位
    leg.hip.rotation.x = Math.sin(legPhase) * 0.62 * movement; // 讓大腿隨移動前後擺動
    leg.knee.rotation.x = Math.max(0, Math.sin(legPhase + Math.PI / 2)) * 0.72 * movement; // 讓小腿依步頻自然彎曲
  }); // 結束腿部關節動畫
  if (character.userData.pet) { // 若角色攜帶寵物則同步更新寵物起伏
    character.userData.pet.position.y = 0.02 + Math.abs(Math.sin(gait * 1.8)) * (isMoving ? 0.045 : 0.012); // 讓寵物移動時跳動且停下時輕微呼吸
  } // 結束寵物動畫更新
  const groundY = character.userData.isPlayer ? character.userData.currentGroundY : character.userData.groundY; // 取得角色目前所在表面的基準高度
  character.position.y = groundY + (isMoving ? Math.abs(Math.cos(gait * 2)) * 0.025 : 0); // 讓行走角色輕微起伏並使停下的腳底貼地
} // 結束客製角色關節動畫

function createCyclist(shirtColor) { // 建立單車與騎士並將車頭對齊前進方向（+Z）
  const cyclist = new THREE.Group(); // 建立外層移動群組（以 +Z 為前進方向）
  const bike = new THREE.Group(); // 建立單車內部群組
  bike.rotation.y = -Math.PI / 2; // 將原本沿 X 軸排列的單車轉向 +Z 前進方向

  const wheels = []; // 保存前後車輪以便滾動
  [-0.7, 0.7].forEach((wheelX) => { // 建立前後兩個低多邊形環狀車輪
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 7, 14), sharedAssets.rubberMat); // 建立車輪幾何體（預設即位於 XY 平面，與車架平行）
    wheel.position.set(wheelX, 0.45, 0); // 設定車輪位置
    wheel.castShadow = true; // 啟用車輪投射陰影
    bike.add(wheel); // 加入單車群組
    wheels.push(wheel); // 存入車輪陣列
  }); // 結束車輪建立迴圈

  addBar(bike, new THREE.Vector3(-0.7, 0.45, 0), new THREE.Vector3(-0.08, 0.45, 0), 0.035, sharedAssets.bikeFrameMat); // 後下叉
  addBar(bike, new THREE.Vector3(-0.08, 0.45, 0), new THREE.Vector3(0.35, 0.82, 0), 0.035, sharedAssets.bikeFrameMat); // 下管
  addBar(bike, new THREE.Vector3(0.35, 0.82, 0), new THREE.Vector3(-0.7, 0.45, 0), 0.035, sharedAssets.bikeFrameMat); // 上管
  addBar(bike, new THREE.Vector3(-0.7, 0.45, 0), new THREE.Vector3(-0.42, 0.88, 0), 0.035, sharedAssets.bikeFrameMat); // 後上叉
  addBar(bike, new THREE.Vector3(-0.42, 0.88, 0), new THREE.Vector3(-0.08, 0.45, 0), 0.035, sharedAssets.bikeFrameMat); // 立管
  addBar(bike, new THREE.Vector3(0.35, 0.82, 0), new THREE.Vector3(0.7, 0.45, 0), 0.04, sharedAssets.bikeFrameMat); // 前叉
  addBar(bike, new THREE.Vector3(0.23, 0.9, 0), new THREE.Vector3(0.49, 0.9, 0), 0.035, sharedAssets.rubberMat); // 車把

  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.08, 0.16), sharedAssets.rubberMat); // 建立座墊方塊
  saddle.position.set(-0.43, 0.94, 0); // 設定座墊位置
  bike.add(saddle); // 加入單車群組

  const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.9 }); // 建立騎士上衣材質
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.49, 7), shirt); // 建立騎士身體圓柱
  torso.position.set(-0.16, 1.18, 0); // 設定身體位置
  torso.rotation.z = -0.35; // 讓身體略微前傾
  torso.castShadow = true; // 啟用身體投射陰影
  bike.add(torso); // 加入單車群組

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 1), sharedAssets.skinMat); // 建立騎士頭部
  head.position.set(-0.31, 1.54, 0); // 設定頭部位置
  head.castShadow = true; // 啟用頭部投射陰影
  bike.add(head); // 加入單車群組

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), shirt); // 建立安全帽球體
  helmet.position.set(-0.31, 1.66, 0); // 設定安全帽位置
  bike.add(helmet); // 加入單車群組

  addBar(bike, new THREE.Vector3(-0.1, 1.32, 0), new THREE.Vector3(0.32, 0.89, 0), 0.055, shirt); // 右手臂
  addBar(bike, new THREE.Vector3(-0.17, 1.31, 0.13), new THREE.Vector3(-0.48, 0.89, 0.12), 0.055, shirt); // 左手臂
  addBar(bike, new THREE.Vector3(-0.19, 0.99, -0.1), new THREE.Vector3(-0.05, 0.52, -0.13), 0.075, sharedAssets.cyclistTrousersMat); // 右腿
  addBar(bike, new THREE.Vector3(-0.28, 0.99, 0.1), new THREE.Vector3(-0.03, 0.5, 0.13), 0.075, sharedAssets.cyclistTrousersMat); // 左腿

  bike.position.y = deckHeight - 0.14; // 對齊車輪底部與平台表面
  cyclist.add(bike); // 將單車與騎士加入移動群組
  cyclist.userData.wheels = wheels; // 保存車輪陣列供動畫旋轉
  scene.add(cyclist); // 加入場景
  return cyclist; // 回傳騎士群組
} // 結束 createCyclist 函式

function addBar(parent, start, end, radius, material) { // 在兩點之間建立圓柱桿件
  const direction = new THREE.Vector3().subVectors(end, start); // 計算起點到終點向量
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 7), material); // 建立符合長度的圓柱
  bar.position.copy(start).add(end).multiplyScalar(0.5); // 放在兩端中點
  bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()); // 對齊桿件方向
  bar.castShadow = true; // 啟用桿件投射陰影
  parent.add(bar); // 加入父群組
  return bar; // 回傳桿件
} // 結束 addBar 函式

function renderScene() { // 更新水面、散步者、單車騎士動畫並渲染畫面
  const delta = Math.min(clock.getDelta(), 0.05); // 取得安全限制後的每影格時間差
  const elapsed = clock.elapsedTime; // 取得場景累計經過時間

  stampStations.forEach((station) => { // 更新完成集章處的圓圈脈衝動畫
    if (station.pulseStart === null) { // 若此集章處沒有正在播放的彈跳效果
      return; // 略過此集章圓圈的動畫更新
    } // 結束集章彈跳狀態檢查
    const progress = (elapsed - station.pulseStart) / 0.7; // 計算圓圈彈跳動畫進度
    if (progress >= 1) { // 若彈跳動畫已經結束
      station.circle.scale.set(1, 1, 1); // 還原圓圈原始尺寸
      station.pulseStart = null; // 清除動畫起始時間
      return; // 結束此圓圈動畫更新
    } // 結束彈跳動畫完成處理
    const pulse = 1 + Math.sin(progress * Math.PI) * 0.38; // 計算先放大再縮回的彈跳倍率
    station.circle.scale.set(pulse, 1, pulse); // 僅沿地面方向放大圓圈
  }); // 結束五個集章圓圈動畫更新

  ripples.forEach((ripple) => { // 更新水紋輕微擴散與透明度變化
    const wave = 0.5 + 0.5 * Math.sin(elapsed * 1.5 + ripple.userData.phase); // 計算 0 到 1 的正弦波
    const scale = ripple.userData.baseScale * (0.96 + wave * 0.08); // 計算微幅縮放
    ripple.scale.set(scale, scale, 1); // 套用縮放
  }); // 結束水紋更新迴圈

  animatedPeople.forEach((person) => { // 更新每位散步者與單車騎士的位置與動作
    if (person.group.userData.isPlayer) { // 若為玩家角色則改用滑鼠點擊目的地路徑
      updatePlayerCharacter(person, delta, elapsed); // 更新玩家移動、朝向與關節動畫
      return; // 玩家不使用一般人物的循環路線
    } // 結束玩家角色分流的位置與動作
    const current = person.route[person.index]; // 取得目前路線點
    const next = person.route[(person.index + 1) % person.route.length]; // 取得下一個路線點
    const segDist = Math.max(0.001, Math.hypot(next.x - current.x, next.z - current.z)); // 計算路段距離
    person.progress += (delta * person.speed) / segDist; // 依速度推進移動進度

    if (person.progress >= 1) { // 若抵達下一個節點
      person.progress -= 1; // 保留剩餘進度
      person.index = (person.index + 1) % person.route.length; // 切換至下一個節點
    } // 結束節點切換

    const from = person.route[person.index]; // 更新後起點
    const to = person.route[(person.index + 1) % person.route.length]; // 更新後終點
    const groundY = person.group.userData.groundY || 0; // 取得地面基準高度

    person.group.position.set( // 設定目前位置
      THREE.MathUtils.lerp(from.x, to.x, person.progress), // X 座標插值
      groundY, // Y 座標高度
      THREE.MathUtils.lerp(from.z, to.z, person.progress) // Z 座標插值
    ); // 結束位置設定

    person.group.rotation.y = Math.atan2(to.x - from.x, to.z - from.z); // 讓人物 +Z 軸面向前進方向

    if (person.group.userData.characterJoints) { // 若為客製角色則使用肩肘與髖膝關節動畫
      animateCustomCharacter(person.group, elapsed, person.speed, true); // 更新客製角色行走與寵物動作
    } else if (person.group.userData.isWalker) { // 若為舊式散步者，更新手腳擺動與步伐起伏
      const swing = Math.sin(elapsed * person.speed * 6.5) * 0.55; // 計算步頻擺動角度
      const [leftLeg, rightLeg] = person.group.userData.legs; // 取得左右腿
      const [leftArm, rightArm] = person.group.userData.arms; // 取得左右手
      leftLeg.rotation.x = swing; // 左腿前後擺動
      rightLeg.rotation.x = -swing; // 右腿反向擺動
      leftArm.rotation.x = -swing * 0.75; // 左手反向擺動
      rightArm.rotation.x = swing * 0.75; // 右手反向擺動
      person.group.position.y = groundY + Math.abs(Math.cos(elapsed * person.speed * 6.5)) * 0.03; // 步伐微幅上下起伏
    } // 結束散步者肢體動畫

    if (person.group.userData.wheels) { // 若為單車騎士，更新車輪向前滾動
      person.group.userData.wheels.forEach((wheel) => { // 逐一旋轉前後車輪
        wheel.rotation.z -= (delta * person.speed) / 0.36; // 依線速度與輪徑計算角位移
      }); // 結束車輪旋轉更新
    } // 結束單車騎士動畫
  }); // 結束人物更新迴圈

  renderer.render(scene, camera); // 使用透視攝影機渲染畫面
} // 結束 renderScene 函式

function adjustSceneZoom(delta) { // 依滑鼠滾輪調整透視攝影機視野角度
  if (!camera) { // 尚未初始化完成時直接返回
    return; // 結束函式
  } // 結束檢查
  zoomOffset = THREE.MathUtils.clamp(zoomOffset + delta * 0.018, -14, 18); // 更新並限制縮放偏移量
  viewSize = computeDefaultFov(camera.aspect); // 重新計算目前視野角度
  camera.fov = viewSize; // 套用新的 FOV
  camera.updateProjectionMatrix(); // 更新攝影機投影矩陣
} // 結束 adjustSceneZoom 函式

function resizeScene(width, height) { // 視窗大小改變時更新渲染器與攝影機
  if (!renderer || !camera) { // 尚未初始化完成時直接返回
    return; // 結束函式
  } // 結束檢查
  renderer.setSize(width, height); // 更新 Three.js 渲染器尺寸
  camera.aspect = width / height; // 更新攝影機寬高比
  viewSize = computeDefaultFov(camera.aspect); // 依新比例重新計算視野角度
  camera.fov = viewSize; // 套用新的視野角度
  camera.updateProjectionMatrix(); // 更新攝影機投影矩陣
} // 結束 resizeScene 函式
