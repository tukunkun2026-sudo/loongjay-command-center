/**
 * OrbitControls（精简全局版，配合 Three.js r160 UMD）
 * 拖转、滚轮缩放、双指缩放平移。不访问网络。
 * 相对 v6：复用临时向量，避免每帧分配；指针事件存坐标而不是复用 Event 对象。
 */
THREE.OrbitControls = function (object, domElement) {
  this.object = object;
  this.domElement = domElement;
  this.enabled = true;
  this.target = new THREE.Vector3();
  this.minDistance = 8;
  this.maxDistance = 120;
  this.enableDamping = true;
  this.dampingFactor = 0.08;
  this.enablePan = true;
  this.enableZoom = true;
  this.enableRotate = true;
  this.minPolarAngle = 0.15;
  this.maxPolarAngle = Math.PI / 2.05;
  this.rotateSpeed = 0.55;
  this.zoomSpeed = 1.0;
  this.panSpeed = 0.6;

  var scope = this;
  var STATE = { NONE: -1, ROTATE: 0, DOLLY: 1, PAN: 2, TOUCH_ROTATE: 3, TOUCH_DOLLY_PAN: 4 };
  var state = STATE.NONE;
  var spherical = new THREE.Spherical();
  var sphericalDelta = new THREE.Spherical();
  var scale = 1;
  var panOffset = new THREE.Vector3();
  var rotateStart = new THREE.Vector2();
  var rotateEnd = new THREE.Vector2();
  var rotateDelta = new THREE.Vector2();
  var panStart = new THREE.Vector2();
  var panEnd = new THREE.Vector2();
  var panDelta = new THREE.Vector2();
  var dollyStart = new THREE.Vector2();
  var dollyEnd = new THREE.Vector2();
  var dollyDelta = new THREE.Vector2();
  var pointers = [];
  var offset = new THREE.Vector3();
  var quat = new THREE.Quaternion().setFromUnitVectors(object.up, new THREE.Vector3(0, 1, 0));
  var quatInverse = quat.clone().invert();
  var panAxis = new THREE.Vector3();

  function findPointer(id) {
    for (var i = 0; i < pointers.length; i++) if (pointers[i].id === id) return i;
    return -1;
  }
  function remember(e) {
    var i = findPointer(e.pointerId);
    var rec = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (i >= 0) pointers[i] = rec;
    else pointers.push(rec);
  }
  function forget(id) {
    var i = findPointer(id);
    if (i >= 0) pointers.splice(i, 1);
  }
  function rotateLeft(a) { sphericalDelta.theta -= a; }
  function rotateUp(a) { sphericalDelta.phi -= a; }
  function panLeft(d) {
    panAxis.setFromMatrixColumn(scope.object.matrix, 0);
    panAxis.multiplyScalar(-d);
    panOffset.add(panAxis);
  }
  function panUp(d) {
    panAxis.setFromMatrixColumn(scope.object.matrix, 1);
    panAxis.multiplyScalar(d);
    panOffset.add(panAxis);
  }
  function pan(dx, dy) {
    var el = scope.domElement;
    var dist = scope.object.position.distanceTo(scope.target);
    var targetDist = dist * Math.tan((scope.object.fov / 2) * Math.PI / 180);
    panLeft(2 * dx * targetDist / el.clientHeight);
    panUp(2 * dy * targetDist / el.clientHeight);
  }
  function dollyOut(d) { scale /= d; }
  function dollyIn(d) { scale *= d; }

  function onPointerDown(e) {
    if (!scope.enabled) return;
    remember(e);
    if (e.pointerType === 'touch') {
      if (pointers.length === 1) {
        state = STATE.TOUCH_ROTATE;
        rotateStart.set(e.clientX, e.clientY);
      } else if (pointers.length >= 2) {
        state = STATE.TOUCH_DOLLY_PAN;
        var dx = pointers[0].x - pointers[1].x;
        var dy = pointers[0].y - pointers[1].y;
        dollyStart.set(0, Math.sqrt(dx * dx + dy * dy));
        panStart.set((pointers[0].x + pointers[1].x) * 0.5, (pointers[0].y + pointers[1].y) * 0.5);
      }
    } else if (e.button === 0) {
      state = STATE.ROTATE;
      rotateStart.set(e.clientX, e.clientY);
    } else if (e.button === 1) {
      state = STATE.DOLLY;
      dollyStart.set(e.clientX, e.clientY);
    } else if (e.button === 2) {
      state = STATE.PAN;
      panStart.set(e.clientX, e.clientY);
    }
    try { scope.domElement.setPointerCapture(e.pointerId); } catch (err) { /* file:// 某些浏览器会拒绝 */ }
  }
  function onPointerMove(e) {
    if (!scope.enabled || state === STATE.NONE) return;
    remember(e);
    var el = scope.domElement;
    if (e.pointerType === 'touch') {
      if (state === STATE.TOUCH_ROTATE && pointers.length === 1) {
        rotateEnd.set(e.clientX, e.clientY);
        rotateDelta.subVectors(rotateEnd, rotateStart).multiplyScalar(scope.rotateSpeed);
        rotateLeft(2 * Math.PI * rotateDelta.x / el.clientHeight);
        rotateUp(2 * Math.PI * rotateDelta.y / el.clientHeight);
        rotateStart.copy(rotateEnd);
      } else if (state === STATE.TOUCH_DOLLY_PAN && pointers.length >= 2) {
        var dx = pointers[0].x - pointers[1].x;
        var dy = pointers[0].y - pointers[1].y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        if (dollyStart.y > 0) {
          var zoom = Math.pow(dist / dollyStart.y, scope.zoomSpeed);
          if (zoom > 1) dollyIn(zoom);
          else if (zoom > 0) dollyOut(1 / zoom);
        }
        dollyStart.set(0, dist);
        var mx = (pointers[0].x + pointers[1].x) * 0.5;
        var my = (pointers[0].y + pointers[1].y) * 0.5;
        panEnd.set(mx, my);
        panDelta.subVectors(panEnd, panStart).multiplyScalar(scope.panSpeed);
        pan(panDelta.x, panDelta.y);
        panStart.copy(panEnd);
      }
    } else if (state === STATE.ROTATE) {
      rotateEnd.set(e.clientX, e.clientY);
      rotateDelta.subVectors(rotateEnd, rotateStart).multiplyScalar(scope.rotateSpeed);
      rotateLeft(2 * Math.PI * rotateDelta.x / el.clientHeight);
      rotateUp(2 * Math.PI * rotateDelta.y / el.clientHeight);
      rotateStart.copy(rotateEnd);
    } else if (state === STATE.DOLLY) {
      dollyEnd.set(e.clientX, e.clientY);
      dollyDelta.subVectors(dollyEnd, dollyStart);
      if (dollyDelta.y > 0) dollyOut(Math.pow(0.95, scope.zoomSpeed));
      else if (dollyDelta.y < 0) dollyIn(Math.pow(0.95, scope.zoomSpeed));
      dollyStart.copy(dollyEnd);
    } else if (state === STATE.PAN) {
      panEnd.set(e.clientX, e.clientY);
      panDelta.subVectors(panEnd, panStart).multiplyScalar(scope.panSpeed);
      pan(panDelta.x, panDelta.y);
      panStart.copy(panEnd);
    }
  }
  function endPointer(e) {
    forget(e.pointerId);
    if (pointers.length === 0) state = STATE.NONE;
    else if (pointers.length === 1) {
      state = STATE.TOUCH_ROTATE;
      rotateStart.set(pointers[0].x, pointers[0].y);
    }
  }

  this.update = function () {
    offset.copy(scope.object.position).sub(scope.target);
    offset.applyQuaternion(quat);
    spherical.setFromVector3(offset);
    if (scope.enableDamping) {
      spherical.theta += sphericalDelta.theta * scope.dampingFactor;
      spherical.phi += sphericalDelta.phi * scope.dampingFactor;
    } else {
      spherical.theta += sphericalDelta.theta;
      spherical.phi += sphericalDelta.phi;
    }
    spherical.phi = Math.max(scope.minPolarAngle, Math.min(scope.maxPolarAngle, spherical.phi));
    spherical.makeSafe();
    spherical.radius *= scale;
    spherical.radius = Math.max(scope.minDistance, Math.min(scope.maxDistance, spherical.radius));
    if (scope.enableDamping) scope.target.addScaledVector(panOffset, scope.dampingFactor);
    else scope.target.add(panOffset);
    offset.setFromSpherical(spherical);
    offset.applyQuaternion(quatInverse);
    scope.object.position.copy(scope.target).add(offset);
    scope.object.lookAt(scope.target);
    if (scope.enableDamping) {
      sphericalDelta.theta *= (1 - scope.dampingFactor);
      sphericalDelta.phi *= (1 - scope.dampingFactor);
      panOffset.multiplyScalar(1 - scope.dampingFactor);
    } else {
      sphericalDelta.set(0, 0, 0);
      panOffset.set(0, 0, 0);
    }
    scale = 1;
  };

  this.dispose = function () {
    scope.domElement.removeEventListener('pointerdown', onPointerDown);
    scope.domElement.removeEventListener('pointermove', onPointerMove);
    scope.domElement.removeEventListener('pointerup', endPointer);
    scope.domElement.removeEventListener('pointercancel', endPointer);
    scope.domElement.removeEventListener('wheel', onWheel);
  };

  function onWheel(e) {
    if (!scope.enabled || !scope.enableZoom) return;
    e.preventDefault();
    if (e.deltaY < 0) dollyIn(Math.pow(0.95, scope.zoomSpeed));
    else dollyOut(Math.pow(0.95, scope.zoomSpeed));
  }

  domElement.addEventListener('pointerdown', onPointerDown);
  domElement.addEventListener('pointermove', onPointerMove);
  domElement.addEventListener('pointerup', endPointer);
  domElement.addEventListener('pointercancel', endPointer);
  domElement.addEventListener('wheel', onWheel, { passive: false });
  domElement.addEventListener('contextmenu', function (e) { e.preventDefault(); });
};
