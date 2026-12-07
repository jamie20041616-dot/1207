let projectedStampLabels = []; // 保存本影格投影後且可見的集章標籤
let stampDescriptionCloseBounds = null; // 保存地點說明卡關閉按鈕的點擊範圍
function setup() { // 初始化 p5.js 畫布與 Three.js 場景
  createCanvas(windowWidth, windowHeight); // 建立覆蓋整個瀏覽器視窗的 p5.js 畫布
  initializeScene(); // 建立 Three.js 場景、玩家角色與五個集章處
  window.addEventListener("pointermove", handleStampPointerMove); // 追蹤滑鼠位置以更新標籤游標
  window.addEventListener("pointerdown", handleStampPointerDown, true); // 在事件捕獲階段處理集章標籤點擊
} // 結束 p5.js 初始化
function draw() { // 每個 p5.js 畫面影格重繪透明 UI
  clear(); // 清空 p5.js 畫布並保留 Three.js 場景可見
  drawStampOverlay(); // 投影集章處並繪製標籤、進度與說明介面
} // 結束 p5.js 繪圖迴圈
function drawStampOverlay() { // 繪製集章標籤、進度面板、說明卡與完成橫幅
  projectedStampLabels = projectStampLocations(); // 每影格依目前攝影機重新投影五個集章座標
  const stampData = getStampUiState(); // 取得集章進度與目前地點說明
  push(); // 保存目前 p5.js 繪圖狀態
  rectMode(CORNER); // 使用左上角座標繪製面板
  noStroke(); // 移除進度面板外框
  fill(12, 35, 54, 220); // 設定半透明深藍色面板底色
  rect(18, 18, 178, 72, 15); // 繪製左上角集章進度面板
  fill(239, 249, 255); // 設定面板標題文字顏色
  textAlign(LEFT, TOP); // 將面板文字靠左並由上往下排列
  textStyle(BOLD); // 使用粗體顯示面板標題
  textSize(14); // 設定面板標題字級
  text("集章進度", 32, 26); // 顯示集章進度標題
  textStyle(NORMAL); // 將進度數字還原為一般字重
  textSize(13); // 設定進度數字字級
  text("已集章：" + stampData.completed + " / " + stampData.total, 32, 49); // 顯示目前已完成的集章數量
  noStroke(); // 移除進度條底槽外框
  fill(255, 255, 255, 65); // 設定進度條底槽顏色
  rect(32, 72, 150, 6, 3); // 繪製集章進度條底槽
  fill(71, 194, 125); // 設定已完成集章的綠色進度
  rect(32, 72, 150 * stampData.completed / stampData.total, 6, 3); // 依完成數量填入進度條
  projectedStampLabels.forEach((label) => { // 逐一繪製投影後可見的白色膠囊標籤
    rectMode(CENTER); // 使用標籤中心座標定位圓角膠囊
    stroke(255, 255, 255, 220); // 為白色膠囊設定清晰外框
    strokeWeight(1); // 設定膠囊外框線寬
    fill(255, 255, 255, 246); // 設定白色半透明膠囊底色
    rect(label.x, label.y, label.width, label.height, label.height / 2); // 在對應 3D 圓圈上方繪製膠囊標籤
    noStroke(); // 移除集章標籤文字外框
    fill(label.completed ? color(35, 137, 83) : color(38, 55, 66)); // 已完成標籤使用綠色文字
    textAlign(CENTER, CENTER); // 將集章編號與名稱置中
    textStyle(BOLD); // 使用粗體顯示集章標籤
    textSize(12); // 設定白色標籤字級
    text(label.text, label.x, label.y + 0.5); // 顯示集章編號與地點名稱
    if (label.completed) { // 若此集章處已完成
      fill(40, 165, 94); // 設定綠色勾選記號顏色
      textSize(13); // 設定勾選記號字級
      text("✓", label.x + label.width / 2 - 14, label.y); // 在標籤右側顯示完成勾選記號
    } // 結束集章完成記號繪製
  }); // 結束五個集章標籤繪製
  const panelLayout = getStampDescriptionPanelLayout(); // 計算畫面下方說明卡與關閉按鈕位置
  if (stampData.activeName) { // 僅在選取集章處或完成蓋章後顯示地點說明卡
    drawStampDescriptionCard(stampData, panelLayout); // 繪製地點名稱、說明文字與關閉按鈕
  } else { // 若目前沒有選取或完成的集章處
    stampDescriptionCloseBounds = null; // 清除隱藏說明卡的關閉按鈕範圍
  } // 結束地點說明卡顯示判斷
  if (stampData.feedback && !stampData.allComplete) { // 若近期完成集章且尚未集滿全部地點
    drawStampFeedback(stampData.feedback, panelLayout); // 顯示短暫集章完成回饋
  } // 結束短暫蓋章回饋
  if (stampData.allComplete) { // 若五個集章處全部完成
    drawStampCompletionBanner(panelLayout); // 顯示中央集章完成橫幅
  } // 結束集章完成提示
  pop(); // 還原 p5.js 繪圖狀態
} // 結束集章 UI 繪製
function projectStampLocations() { // 使用攝影機矩陣將 3D 集章座標投影到 p5.js 畫面
  if (!camera || !renderer) { // 確認 Three.js 攝影機與畫布已經建立
    return []; // 場景尚未初始化時回傳空標籤清單
  } // 結束場景初始化檢查
  camera.updateMatrixWorld(true); // 更新攝影機世界矩陣及其反矩陣
  const locations = getStampLocations(); // 讀取場景提供的集章處世界座標
  const projected = locations.map((location) => { // 將每個集章處轉換為螢幕座標
    const worldPoint = new THREE.Vector4(location.x, location.y + 0.62, location.z, 1); // 將標籤錨點放在 3D 圓圈上方
    worldPoint.applyMatrix4(camera.matrixWorldInverse); // 使用攝影機世界反矩陣轉換至攝影機座標
    worldPoint.applyMatrix4(camera.projectionMatrix); // 使用攝影機投影矩陣轉換至裁切座標
    const ndcX = worldPoint.x / worldPoint.w; // 計算標籤的標準化水平座標
    const ndcY = worldPoint.y / worldPoint.w; // 計算標籤的標準化垂直座標
    const ndcZ = worldPoint.z / worldPoint.w; // 計算標籤的標準化深度座標
    return { id: location.id, name: location.name, description: location.description, text: "#" + location.id + " " + location.name, x: (ndcX + 1) * width / 2, y: (1 - ndcY) * height / 2, width: Math.max(124, 55 + location.name.length * 16), height: 30, visible: worldPoint.w > 0 && ndcZ >= -1 && ndcZ <= 1 && ndcX >= -1.08 && ndcX <= 1.08 && ndcY >= -1.08 && ndcY <= 1.08, completed: location.completed }; // 回傳螢幕座標、文字、大小與可視狀態
  }); // 結束五個集章座標投影
  return arrangeStampLabels(projected.filter((label) => label.visible)); // 避開介面遮擋後回傳可見標籤
} // 結束集章世界座標投影
function arrangeStampLabels(labels) { // 調整膠囊標籤避免超出畫面或被 UI 遮擋
  const playerPanel = document.getElementById("player-panel"); // 取得可能遮住標籤的玩家設定面板
  const cameraButton = document.getElementById("camera-toggle"); // 取得可能遮住標籤的攝影機按鈕
  const blockedAreas = [{ left: 18, right: 196, top: 18, bottom: 90 }, { left: 18, right: width - 18, top: height - 84, bottom: height - 16 }]; // 設定進度面板與底部說明卡的避讓範圍
  if (playerPanel && playerPanel.open) { // 若玩家設定面板目前展開
    blockedAreas.push(playerPanel.getBoundingClientRect()); // 避免膠囊標籤被玩家設定面板遮住
  } // 結束玩家面板避讓設定
  if (cameraButton) { // 若攝影機控制按鈕已建立
    blockedAreas.push(cameraButton.getBoundingClientRect()); // 避免膠囊標籤與攝影機按鈕重疊
  } // 結束攝影機按鈕避讓設定
  const placedLabels = []; // 保存已配置位置的標籤避免互相重疊
  return labels.map((label) => { // 依序替每個標籤尋找合適畫面位置
    const minX = label.width / 2 + 8; // 設定標籤距離畫面左緣的最小間距
    const maxX = width - label.width / 2 - 8; // 設定標籤距離畫面右緣的最小間距
    const originX = constrain(label.x, minX, maxX); // 先將標籤水平位置限制在畫布範圍
    const stepX = label.width / 2 + 10; // 設定水平調整標籤位置時的避讓距離
    const candidates = [{ x: originX, y: label.y }, { x: originX, y: label.y - 42 }, { x: originX, y: label.y + 42 }, { x: originX, y: label.y - 60 }, { x: originX, y: label.y + 60 }, { x: originX - stepX, y: label.y }, { x: originX + stepX, y: label.y }, { x: originX - stepX, y: label.y - 48 }, { x: originX + stepX, y: label.y - 48 }, { x: originX - stepX, y: label.y + 48 }, { x: originX + stepX, y: label.y + 48 }]; // 依序嘗試集章圓圈周圍的位置
    const position = candidates.find((candidate) => { // 尋找不會被其他元素遮擋的標籤位置
      const insideCanvas = candidate.x >= minX && candidate.x <= maxX && candidate.y >= 28 && candidate.y <= height - 104; // 確認膠囊完整位於畫布可用範圍
      const overlapsArea = blockedAreas.some((area) => candidate.x + label.width / 2 > area.left && candidate.x - label.width / 2 < area.right && candidate.y + label.height / 2 > area.top && candidate.y - label.height / 2 < area.bottom); // 檢查是否與面板或按鈕重疊
      const overlapsLabel = placedLabels.some((placed) => Math.abs(candidate.x - placed.x) < (label.width + placed.width) / 2 + 4 && Math.abs(candidate.y - placed.y) < (label.height + placed.height) / 2 + 4); // 檢查是否與先前標籤重疊
      return insideCanvas && !overlapsArea && !overlapsLabel; // 僅採用完整可見且沒有遮擋的候選位置
    }); // 結束標籤位置搜尋
    const placed = { ...label, x: position ? position.x : originX, y: position ? position.y : label.y }; // 套用最接近集章圓圈的可用位置
    placedLabels.push(placed); // 保存標籤位置供後續標籤避讓
    return placed; // 回傳可供繪圖與點擊的標籤座標
  }); // 結束標籤位置配置
} // 結束集章標籤位置排列
function getStampDescriptionPanelLayout() { // 計算底部地點說明卡與關閉按鈕的位置
  const panelWidth = Math.min(width - 36, 460); // 依視窗寬度限制說明卡寬度
  const panelHeight = 68; // 設定說明卡高度
  const panelX = (width - panelWidth) / 2; // 將說明卡水平置中
  const panelY = height - panelHeight - 16; // 將說明卡固定在畫面底部
  return { width: panelWidth, height: panelHeight, x: panelX, y: panelY, closeX: panelX + panelWidth - 20, closeY: panelY + 18 }; // 回傳說明卡與關閉按鈕位置
} // 結束地點說明卡版面計算
function drawStampDescriptionCard(stampData, layout) { // 繪製底部地點名稱、介紹與關閉按鈕
  rectMode(CORNER); // 使用左上角座標繪製說明卡
  noStroke(); // 移除深色說明卡外框
  fill(12, 35, 54, 226); // 設定半透明深色說明卡底色
  rect(layout.x, layout.y, layout.width, layout.height, 15); // 繪製畫面下方中央的地點說明卡
  fill(255, 255, 255); // 設定地點名稱文字顏色
  textAlign(LEFT, CENTER); // 將地點名稱靠左垂直置中
  textStyle(BOLD); // 使用粗體顯示地點名稱
  textSize(13); // 設定地點名稱字級
  text(stampData.activeName, layout.x + 14, layout.y + 19); // 顯示目前集章處名稱
  fill(218, 234, 241); // 設定地點介紹文字顏色
  textStyle(NORMAL); // 將地點介紹還原為一般字重
  textSize(11); // 設定地點介紹字級
  text(stampData.description, layout.x + 14, layout.y + 45, layout.width - 44, 30); // 顯示集章處地點介紹文字
  fill(223, 237, 244, 220); // 設定說明卡關閉符號顏色
  textAlign(CENTER, CENTER); // 將關閉符號置中
  textStyle(BOLD); // 使用粗體繪製關閉符號
  textSize(17); // 設定關閉符號字級
  text("×", layout.closeX, layout.closeY); // 在卡片右上角繪製可點擊的關閉符號
  stampDescriptionCloseBounds = { x: layout.closeX, y: layout.closeY, radius: 16 }; // 保存關閉符號的滑鼠點擊範圍
} // 結束地點說明卡繪製
function drawStampFeedback(message, layout) { // 在底部說明卡上方顯示短暫蓋章回饋
  const feedbackWidth = Math.min(width - 40, Math.max(190, textWidth(message) + 32)); // 依提示文字長度計算回饋膠囊寬度
  rectMode(CENTER); // 使用中心座標繪製回饋膠囊
  noStroke(); // 移除回饋膠囊外框
  fill(45, 154, 98, 238); // 設定綠色集章成功底色
  rect(width / 2, layout.y - 43, feedbackWidth, 34, 17); // 在地點說明卡上方顯示蓋章提示
  fill(255, 255, 255); // 設定蓋章提示文字顏色
  textAlign(CENTER, CENTER); // 將蓋章提示文字置中
  textStyle(BOLD); // 使用粗體顯示蓋章回饋
  textSize(12); // 設定蓋章提示字級
  text(message, width / 2, layout.y - 43); // 顯示蓋章成功訊息
} // 結束蓋章提示繪製
function drawStampCompletionBanner(layout) { // 繪製五個集章全部完成的慶祝橫幅
  const bannerWidth = Math.min(width - 40, 390); // 依視窗寬度限制完成橫幅寬度
  rectMode(CENTER); // 使用中心座標繪製完成橫幅
  noStroke(); // 移除完成橫幅外框
  fill(37, 139, 86, 245); // 設定深綠色完成橫幅底色
  rect(width / 2, layout.y - 43, bannerWidth, 42, 18); // 在底部說明卡上方繪製完成橫幅
  fill(255, 255, 255); // 設定完成文字顏色
  textAlign(CENTER, CENTER); // 將完成文字置中
  textStyle(BOLD); // 使用粗體凸顯完成訊息
  textSize(15); // 設定完成橫幅字級
  text("恭喜完成全部 5 個集章！", width / 2, layout.y - 43); // 顯示全部集章完成訊息
} // 結束集章完成橫幅繪製
function findStampLabelAtPosition(x, y) { // 判斷指定螢幕座標是否位於可見集章膠囊
  return projectedStampLabels.find((label) => Math.abs(x - label.x) <= label.width / 2 && Math.abs(y - label.y) <= label.height / 2); // 回傳被命中的標籤或未命中結果
} // 結束集章標籤命中測試
function handleStampPointerMove(event) { // 依滑鼠位置更新標籤懸停狀態與游標樣式
  const hoveredLabel = !cameraControlEnabled && event.target === renderer.domElement ? findStampLabelAtPosition(event.clientX, event.clientY) : null; // 僅在場景畫布且未操作攝影機時判定標籤懸停
  cursor(hoveredLabel ? HAND : ARROW); // 使用 p5.js 將懸停標籤時的游標切換為手型
  if (renderer && renderer.domElement) { // 確認 Three.js 畫布已存在
    renderer.domElement.style.cursor = cameraControlEnabled ? (cameraDragging ? "grabbing" : "grab") : hoveredLabel ? "pointer" : "default"; // 將實際滑鼠目標的游標設為手型、一般箭頭或攝影機拖曳符號
  } // 結束 Three.js 畫布游標更新
} // 結束集章標籤懸停處理
function handleStampPointerDown(event) { // 在 p5.js 事件層判定集章標籤與說明卡關閉點擊
  if (event.button !== 0 || cameraControlEnabled || event.target !== renderer.domElement) { // 略過非左鍵、攝影機控制或其他頁面元件點擊
    return; // 不處理無效的集章介面點擊
  } // 結束滑鼠點擊條件檢查
  if (stampDescriptionCloseBounds && Math.hypot(event.clientX - stampDescriptionCloseBounds.x, event.clientY - stampDescriptionCloseBounds.y) <= stampDescriptionCloseBounds.radius) { // 判斷是否點擊地點說明卡的關閉符號
    event.preventDefault(); // 阻止瀏覽器預設指標行為
    event.stopPropagation(); // 避免關閉卡片時同時命令角色移動
    clearActiveStampDescription(); // 關閉目前顯示的地點說明卡
    return; // 完成關閉操作後結束事件處理
  } // 結束說明卡關閉判定
  const label = findStampLabelAtPosition(event.clientX, event.clientY); // 檢查滑鼠是否點中白色集章標籤
  if (!label) { // 若點擊位置不在集章標籤內
    return; // 保留 scene.js 一般平台點擊移動功能
  } // 結束集章標籤命中檢查
  event.preventDefault(); // 阻止瀏覽器預設指標行為
  event.stopPropagation(); // 避免同一次點擊被場景地面移動事件重複處理
  movePlayerToStamp(label.id); // 命令玩家沿可行走路徑前往指定集章處
} // 結束 p5.js 集章標籤點擊處理
function mouseWheel(event) { // 以 p5.js 滑鼠滾輪調整 Three.js 攝影機視野
  adjustSceneZoom(event.deltaY); // 依滾輪垂直移動量更新 viewSize
  return false; // 阻止瀏覽器預設頁面捲動
} // 結束滑鼠滾輪處理
function windowResized() { // 視窗尺寸改變時同步調整 p5.js 與 Three.js 畫布
  resizeCanvas(windowWidth, windowHeight); // 更新 p5.js 畫布大小
  resizeScene(windowWidth, windowHeight); // 更新 Three.js 畫布與攝影機投影比例
} // 結束視窗尺寸更新
let stampScreenBoxes = []; // 保存每幀投影計算出的白色膠囊標籤螢幕點擊區域
let activeDescriptionCard = null; // 保存目前畫面下方顯示的集章地點說明物件
let descriptionTimer = 0; // 保存說明卡片自動隱藏的倒數計時（秒）
let lastStampedId = null; // 紀錄上一次觸發蓋章的集章處編號，避免重複彈出卡片

function setup() { // p5.js 初始化函式：建立畫布並啟動 Three.js 3D 場景
  createCanvas(windowWidth, windowHeight); // 建立與瀏覽器視窗同寬高的 p5.js 畫布
  initializeScene(); // 初始化 Three.js 場景、平台、橋樑、紅綠燈、集章處與角色
} // 結束 setup 函式

function draw() { // p5.js 每影格繪圖函式：繪製集章標籤、進度面板、狀態提示與說明卡
  clear(); // 清空 p5.js 2D 畫布並保持透明，讓底層 Three.js 3D 場景完整透出

  const dt = Math.min(deltaTime / 1000, 0.05); // 取得安全限制後的每影格時間差（秒）
  updateStampUIState(dt); // 檢查是否有新完成的集章並更新下方說明卡計時

  stampScreenBoxes = []; // 每一幀重新計算所有白色膠囊標籤的螢幕座標與點擊框
  const stamps = getStampPoints(); // 取得目前 5 個集章處的 3D 位置與狀態資料

  stamps.forEach((stamp, idx) => { // 逐一將 3D 集章位置投影到 2D 螢幕並繪製白色膠囊標籤
    const screenPos = projectWorldToScreen(stamp.x, stamp.y + 1.15, stamp.z); // 將集章圓圈上方 3D 點轉為 2D 螢幕座標
    if (!screenPos.visible) { // 若投影點位於攝影機後方則不繪製標籤
      return; // 跳過此集章處的標籤繪製
    } // 結束可見性檢查

    const labelText = `${idx + 1}. ${stamp.name}${stamp.stamped ? " ✓" : ""}`; // 組合標籤文字：編號 + 名稱 + 完成勾號
    textSize(13); // 設定標籤文字大小以計算膠囊寬度
    const textW = textWidth(labelText); // 計算標籤文字像素寬度
    const pillW = Math.max(88, textW + 28); // 計算白色膠囊標籤寬度並留出左右內距
    const pillH = 30; // 設定白色膠囊標籤高度
    const clampedX = constrain(screenPos.x, pillW / 2 + 8, width - pillW / 2 - 8); // 限制標籤 X 不超出視窗左右邊界
    const clampedY = constrain(screenPos.y, pillH / 2 + 8, height - pillH / 2 - 8); // 限制標籤 Y 不超出視窗上下邊界

    const isHovered = // 判斷滑鼠目前是否停留在這顆白色膠囊標籤上方
      mouseX >= clampedX - pillW / 2 && // 檢查滑鼠 X 左界
      mouseX <= clampedX + pillW / 2 && // 檢查滑鼠 X 右界
      mouseY >= clampedY - pillH / 2 && // 檢查滑鼠 Y 上界
      mouseY <= clampedY + pillH / 2; // 檢查滑鼠 Y 下界

    drawCapsuleLabel(clampedX, clampedY, pillW, pillH, labelText, stamp.stamped, isHovered); // 繪製白色膠囊標籤

    stampScreenBoxes.push({ // 記錄此標籤的點擊範圍與對應集章資料
      stampId: stamp.id, // 集章處唯一編號
      left: clampedX - pillW / 2, // 矩形左邊界
      right: clampedX + pillW / 2, // 矩形右邊界
      top: clampedY - pillH / 2, // 矩形上邊界
      bottom: clampedY + pillH / 2, // 矩形下邊界
      hovered: isHovered // 是否處於懸停狀態
    }); // 結束點擊框記錄
  }); // 結束集章標籤繪製迴圈

  const anyLabelHovered = stampScreenBoxes.some((box) => box.hovered); // 檢查是否有任一標籤被滑鼠懸停
  cursor(anyLabelHovered ? HAND : ARROW); // 懸停於標籤時切換為手型游標，否則恢復預設箭頭

  drawTopLeftHud(stamps); // 在左上角繪製集章進度與紅綠燈/主角狀態面板
  drawBottomDescriptionCard(); // 在畫面下方繪製集章地點說明卡片
  drawCompletionBanner(stamps); // 若 5 個集章全部完成，在畫面中央顯示完成訊息
} // 結束 draw 函式

function updateStampUIState(dt) { // 同步蓋章狀態與下方地點說明卡片顯示時間
  const stamps = getStampPoints(); // 取得最新集章處狀態
  const newlyStamped = stamps.find((s) => s.stamped && s.id !== lastStampedId && s.justStamped); // 尋找剛完成蓋章的點位
  if (newlyStamped) { // 若有剛蓋章的集章處
    lastStampedId = newlyStamped.id; // 記錄已處理的集章編號
    activeDescriptionCard = { // 設定下方說明卡片內容
      name: newlyStamped.name, // 地點名稱
      description: newlyStamped.description // 地點說明文字
    }; // 結束卡片內容設定
    descriptionTimer = 7.0; // 設定說明卡片顯示 7 秒
    consumeJustStampedFlag(newlyStamped.id); // 清除剛蓋章旗標避免重複觸發
  } // 結束新蓋章判斷

  if (descriptionTimer > 0) { // 若說明卡片仍在顯示倒數中
    descriptionTimer = Math.max(0, descriptionTimer - dt); // 遞減顯示時間
    if (descriptionTimer === 0) { // 時間到則隱藏說明卡片
      activeDescriptionCard = null; // 清空目前說明卡片
    } // 結束隱藏判斷
  } // 結束倒數計時處理
} // 結束 updateStampUIState 函式

function drawCapsuleLabel(cx, cy, w, h, label, isStamped, isHovered) { // 使用 p5.js 繪製白色膠囊標籤
  push(); // 保存目前 p5.js 繪圖狀態
  rectMode(CENTER); // 以中心點 (cx, cy) 繪製圓角矩形
  textAlign(CENTER, CENTER); // 文字水平與垂直皆置中對齊
  textSize(13); // 設定標籤字體大小

  drawingContext.shadowColor = "rgba(15, 23, 42, 0.18)"; // 設定膠囊標籤柔和投影顏色
  drawingContext.shadowBlur = isHovered ? 14 : 8; // 懸停時放大陰影提升立體感
  drawingContext.shadowOffsetY = isHovered ? 5 : 3; // 設定垂直投影位移

  fill(isHovered ? 248 : 255, isHovered ? 250 : 252, 255, 248); // 設定膠囊底色為明亮純白
  stroke(isStamped ? color(46, 204, 113) : color(255, 136, 0), isHovered ? 255 : 210); // 已蓋章顯示綠框，未蓋章顯示橘框
  strokeWeight(isHovered ? 2.5 : 2); // 設定邊框粗細
  rect(cx, cy, w, h, h / 2); // 圓角半徑設為高度一半，形成膠囊造型

  drawingContext.shadowBlur = 0; // 清除文字陰影避免文字模糊
  drawingContext.shadowOffsetY = 0; // 清除文字陰影位移
  fill(isStamped ? color(21, 128, 61) : color(30, 41, 59)); // 已蓋章文字呈深綠，未蓋章呈深灰
  noStroke(); // 文字不使用描邊
  text(label, cx, cy + 0.5); // 繪製膠囊標籤文字
  pop(); // 還原 p5.js 繪圖狀態
} // 結束 drawCapsuleLabel 函式

function drawTopLeftHud(stamps) { // 在左上角繪製集章進度、紅綠燈與主角狀態
  const stampedCount = stamps.filter((s) => s.stamped).length; // 計算目前已收集的印章數量
  const totalCount = stamps.length; // 取得集章處總數（5）
  const lightState = getTrafficLightState(); // 取得目前紅綠燈狀態（"GREEN" 或 "RED"）
  const heroStatus = getHeroStatusText(); // 取得主角目前行為狀態文字

  push(); // 保存繪圖狀態
  const panelX = 16; // 面板左上角 X
  const panelY = 16; // 面板左上角 Y
  const panelW = 248; // 面板寬度
  const panelH = 112; // 面板高度

  fill(255, 255, 255, 228); // 設定半透明白色面板底色
  stroke(203, 213, 225, 220); // 設定淺灰邊框
  strokeWeight(1.2); // 設定邊框粗細
  rect(panelX, panelY, panelW, panelH, 14); // 繪製圓角資訊面板

  noStroke(); // 關閉文字描邊
  fill(15, 23, 42); // 設定深色標題文字
  textAlign(LEFT, TOP); // 文字靠左對齊頂部
  textSize(15); // 設定標題字體大小
  textStyle(BOLD); // 設定粗體
  text(`集章進度：${stampedCount} / ${totalCount}`, panelX + 14, panelY + 12); // 顯示集章進度數字

  const barX = panelX + 14; // 進度條起點 X
  const barY = panelY + 36; // 進度條起點 Y
  const barW = panelW - 28; // 進度條總寬度
  const barH = 10; // 進度條高度
  fill(226, 232, 240); // 進度條背景槽顏色
  rect(barX, barY, barW, barH, 5); // 繪製進度條底槽

  const ratio = totalCount > 0 ? stampedCount / totalCount : 0; // 計算完成比例
  fill(stampedCount === totalCount ? color(46, 204, 113) : color(255, 136, 0)); // 依進度或完成狀態填色
  rect(barX, barY, barW * ratio, barH, 5); // 繪製目前進度條長度

  textStyle(NORMAL); // 恢復正常字重
  textSize(12.5); // 設定狀態文字大小
  const isGreen = lightState === "GREEN"; // 判斷是否為綠燈
  fill(isGreen ? color(21, 128, 61) : color(185, 28, 28)); // 綠燈顯示綠色文字，紅燈顯示紅色文字
  text(isGreen ? "號誌：綠燈（可通行）" : "號誌：紅燈（請停等）", panelX + 14, panelY + 56); // 顯示紅綠燈狀態

  fill(71, 85, 105); // 設定主角狀態文字顏色
  text(`主角狀態：${heroStatus}`, panelX + 14, panelY + 78); // 顯示主角目前行為（行走/等紅燈/坐長椅等）

  textSize(11); // 設定操作提示字體大小
  fill(100, 116, 139); // 設定次要提示文字顏色
  text("點標籤前往集章｜點長椅坐下休息", panelX + 14, panelY + 96); // 顯示操作提示
  pop(); // 還原繪圖狀態
} // 結束 drawTopLeftHud 函式

function drawBottomDescriptionCard() { // 在畫面下方繪製目前集章地點的說明卡片
  if (!activeDescriptionCard) { // 若目前沒有要顯示的地點說明則直接返回
    return; // 結束函式
  } // 結束檢查

  push(); // 保存繪圖狀態
  const cardW = Math.min(540, width - 32); // 依視窗寬度自適應說明卡片寬度
  const cardH = 92; // 設定說明卡片高度
  const cardX = (width - cardW) / 2; // 水平置中 X 座標
  const cardY = height - cardH - 22; // 距離畫面底部 22px 的 Y 座標

  fill(15, 23, 42, 232); // 設定深色半透明卡片底色
  stroke(46, 204, 113, 220); // 設定綠色邊框呼應蓋章完成
  strokeWeight(1.8); // 設定邊框粗細
  rect(cardX, cardY, cardW, cardH, 14); // 繪製圓角說明卡片

  noStroke(); // 關閉描邊
  fill(134, 239, 172); // 設定地點標題顏色為亮淺綠
  textAlign(LEFT, TOP); // 文字靠左對齊
  textSize(15); // 設定地點標題字體大小
  textStyle(BOLD); // 粗體顯示地點名稱
  text(`已集章：${activeDescriptionCard.name}`, cardX + 18, cardY + 14); // 繪製地點名稱

  fill(241, 245, 249); // 設定說明內文為淺白灰
  textStyle(NORMAL); // 恢復正常字重
  textSize(13.5); // 設定說明內文字體大小
  text(activeDescriptionCard.description, cardX + 18, cardY + 40, cardW - 36, 42); // 自動換行繪製地點說明
  pop(); // 還原繪圖狀態
} // 結束 drawBottomDescriptionCard 函式

function drawCompletionBanner(stamps) { // 當 5 個集章全部完成時顯示完成訊息橫幅
  const allCompleted = stamps.length > 0 && stamps.every((s) => s.stamped); // 檢查是否所有集章點皆已蓋章
  if (!allCompleted) { // 若尚未全部集滿則不顯示
    return; // 結束函式
  } // 結束檢查

  push(); // 保存繪圖狀態
  const bannerW = Math.min(460, width - 40); // 設定完成橫幅寬度
  const bannerH = 64; // 設定完成橫幅高度
  const bannerX = (width - bannerW) / 2; // 水平置中 X
  const bannerY = 22; // 靠近頂部中央 Y

  fill(22, 163, 74, 242); // 設定慶祝綠色背景
  stroke(255, 255, 255, 230); // 設定白色外框
  strokeWeight(2); // 設定邊框粗細
  rect(bannerX, bannerY, bannerW, bannerH, 32); // 繪製膠囊狀完成橫幅

  noStroke(); // 關閉描邊
  fill(255); // 純白字體
  textAlign(CENTER, CENTER); // 水平與垂直置中
  textSize(16); // 設定完成訊息字體大小
  textStyle(BOLD); // 粗體顯示
  text("恭喜完成全部 5 個集章處！浮島探索大成功！", bannerX + bannerW / 2, bannerY + bannerH / 2); // 繪製完成訊息
  pop(); // 還原繪圖狀態
} // 結束 drawCompletionBanner 函式

function mousePressed() { // 滑鼠點擊事件：先檢查是否點到集章標籤，再檢查是否點到 3D 長椅
  for (const box of stampScreenBoxes) { // 逐一檢查滑鼠點擊是否落在某個白色膠囊標籤內
    if ( // 判斷點擊座標是否在標籤矩形範圍內
      mouseX >= box.left && // 左界
      mouseX <= box.right && // 右界
      mouseY >= box.top && // 上界
      mouseY <= box.bottom // 下界
    ) { // 命中白色膠囊標籤
      moveHeroToStamp(box.stampId); // 指派主角沿路徑走向該集章處
      return; // 處理完成後直接返回，避免同時觸發其他點擊事件
    } // 結束命中判斷
  } // 結束標籤點擊檢查迴圈

  handleSceneClick(mouseX, mouseY, width, height); // 若未點到標籤，交由 scene.js 檢查是否點到 3D 長椅
} // 結束 mousePressed 函式

function mouseWheel(event) { // 滑鼠滾輪事件：調整 viewSize 進行透視攝影機縮放
  adjustSceneZoom(event.deltaY); // 呼叫 scene.js 更新 viewSize 與攝影機投影矩陣
  return false; // 阻止瀏覽器預設捲動行為
} // 結束 mouseWheel 函式

function windowResized() { // 視窗大小改變事件：同步調整 p5.js 畫布與 Three.js 場景
  resizeCanvas(windowWidth, windowHeight); // 調整 p5.js 畫布尺寸
  resizeScene(windowWidth, windowHeight); // 同步更新 Three.js 渲染器與攝影機
} // 結束 windowResized 函式