
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// 建立場景
const scene = new THREE.Scene();
const panoramaModelScene = new THREE.Scene();

// 建立相機
const camera = new THREE.PerspectiveCamera(
    45,
    1,
    0.1,
    1000
);

camera.position.set(0, 2, 5);

// 建立渲染器
const container = document.getElementById("model-viewer");
const hotspotContainer = document.getElementById("dog-model-hotspot");

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true
});

renderer.setPixelRatio(window.devicePixelRatio);
container.appendChild(renderer.domElement);

let hotspotRenderer = null;
let hotspotCamera = null;
if (hotspotContainer) {
    hotspotRenderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true
    });
    hotspotRenderer.setPixelRatio(window.devicePixelRatio);
    hotspotRenderer.setClearColor(0x000000, 0);
    hotspotContainer.appendChild(hotspotRenderer.domElement);
    hotspotCamera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    hotspotCamera.position.set(0, 0.9, 3.5);
    hotspotCamera.lookAt(0, 0.75, 0);
}

// 燈光
const light = new THREE.DirectionalLight(0xffffff, 3);
light.position.set(3, 5, 5);
scene.add(light);
panoramaModelScene.add(light.clone());

scene.add(new THREE.AmbientLight(0xffffff, 1));
panoramaModelScene.add(new THREE.AmbientLight(0xffffff, 1));

// 滑鼠控制
const controls = new OrbitControls(
    camera,
    renderer.domElement
);

controls.enableDamping = true;
controls.target.set(0, 0.75, 0);
controls.update();
controls.saveState();

// 載入 Blender GLB 模型
let model = null;
let panoramaModel = null;
let rotating = false;
let visible = true;
let originalColors = [];

const loader = new GLTFLoader();

loader.load(
    "models/dog.glb",

    function (gltf) {
        model = gltf.scene;
        const ground = model.getObjectByName("Ground");
        if (ground && ground.parent) ground.parent.remove(ground);

        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = 1.5 / size.y;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
        scene.add(model);

        panoramaModel = model.clone(true);
        panoramaModel.traverse(function (child) {
            if (child.isMesh) {
                child.material = Array.isArray(child.material)
                    ? child.material.map(function (material) { return material.clone(); })
                    : child.material.clone();
            }
        });
        panoramaModelScene.add(panoramaModel);

        [model, panoramaModel].forEach(function (root) {
            root.traverse(function (child) {
                if (!child.isMesh) return;
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach(function (material) {
                    if (material.color) originalColors.push({ material: material, color: material.color.clone() });
                });
            });
        });

        document.getElementById("model-status").textContent = "";
    },

    undefined,

    function (error) {
        console.error("模型載入失敗：", error);
        document.getElementById("model-status").textContent = "模型載入失敗，請確認 models/dog.glb 檔案存在並使用網頁伺服器開啟。";
    }
);

// 調整畫面大小
function resize() {
    const width = container.clientWidth;
    const height = container.clientHeight;

    if (width && height) {
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    }

    resizeHotspot();
}

function resizeHotspot() {
    if (hotspotRenderer && hotspotContainer) {
        const hotspotWidth = hotspotContainer.clientWidth;
        const hotspotHeight = hotspotContainer.clientHeight;
        if (hotspotWidth && hotspotHeight) {
            hotspotCamera.aspect = hotspotWidth / hotspotHeight;
            hotspotCamera.updateProjectionMatrix();
            hotspotRenderer.setSize(hotspotWidth, hotspotHeight);
        }
    }
}

window.addEventListener("resize", resize);
resize();

// 按鈕一：旋轉模型
window.rotateModel = function () {
    rotating = !rotating;
};

// 按鈕二：更換模型顏色
let colorIndex = 0;

const colors = [
    0xff0000,
    0x00ccff,
    0x00ff88,
    0xffcc00
];

window.changeColor = function () {
    if (!model) return;

    colorIndex = (colorIndex + 1) % colors.length;

    [model, panoramaModel].forEach(function (root) {
        root.traverse(function (child) {
            if (!child.isMesh) return;
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach(function (material) {
                if (material.color) material.color.setHex(colors[colorIndex]);
            });
        });
    });
};

// 按鈕三：顯示或隱藏模型
window.toggleModel = function () {
    if (!model) return;

    visible = !visible;
    model.visible = visible;
    panoramaModel.visible = visible;
};

window.resetModel = function () {
    if (!model) return;

    rotating = false;
    visible = true;
    model.visible = true;
    panoramaModel.visible = true;
    model.rotation.set(0, 0, 0);
    panoramaModel.rotation.set(0, 0, 0);
    originalColors.forEach(function (entry) {
        entry.material.color.copy(entry.color);
    });
    colorIndex = 0;
    controls.reset();
};

const dogDialogueLines = [
    "這是跨海大橋",
    "鵬灣跨海大橋位於屏東縣大鵬灣國家風景區內，是全台首座、也是目前全台唯二現存的可開啟式橋樑",
    "汪汪汪汪汪汪汪"
];
let previousDogDialogueIndex = -1;

function showDogDialogue() {
    if (!hotspotContainer) return;

    const dialogue = hotspotContainer.querySelector(".dog-model-dialogue");
    const dialogueText = hotspotContainer.querySelector(".dog-dialogue-text");
    const availableLines = dogDialogueLines
        .map(function (line, index) { return index; })
        .filter(function (index) { return index !== previousDogDialogueIndex; });
    const nextIndex = availableLines[Math.floor(Math.random() * availableLines.length)];

    previousDogDialogueIndex = nextIndex;
    dialogueText.textContent = dogDialogueLines[nextIndex];
    dialogue.hidden = false;
}

window.showDogDialogue = showDogDialogue;

if (hotspotContainer) {
    hotspotContainer.querySelector(".dog-dialogue-next").addEventListener("click", function (event) {
        event.stopPropagation();
        showDogDialogue();
    });

    hotspotContainer.querySelector(".dog-dialogue-close").addEventListener("click", function (event) {
        event.stopPropagation();
        hotspotContainer.querySelector(".dog-model-dialogue").hidden = true;
    });
}

// 全景與模型區域切換
window.showPanorama = function () {
    document.getElementById("pano").style.display = "block";
    document.getElementById("model-section").style.display = "none";
    requestAnimationFrame(resizeHotspot);
};

window.showModel = function () {
    document.getElementById("pano").style.display = "none";
    document.getElementById("model-section").style.display = "block";
    resize();
};

// 預設顯示全景
window.showPanorama();

// 動畫
function animate() {
    requestAnimationFrame(animate);

    if (model && rotating) {
        model.rotation.y += 0.01;
        panoramaModel.rotation.y += 0.01;
    }

    controls.update();
    renderer.render(scene, camera);
    if (hotspotRenderer && hotspotCamera) {
        hotspotRenderer.render(panoramaModelScene, hotspotCamera);
    }
}

animate();
