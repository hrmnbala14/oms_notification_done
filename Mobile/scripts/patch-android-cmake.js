const fs = require("fs");
const path = require("path");

const patches = [
  {
    file: "node_modules/react-native-screens/android/src/main/jni/CMakeLists.txt",
    anchor: "    ReactAndroid::reactnative\n    ReactAndroid::jsi\n    fbjni::fbjni",
    replacement:
      "    ReactAndroid::reactnative\n    ReactAndroid::jsi\n    fbjni::fbjni\n    c++_shared",
  },
  {
    file: "node_modules/react-native-svg/android/src/main/jni/CMakeLists.txt",
    anchor: "    ReactAndroid::reactnative\n    ReactAndroid::jsi",
    replacement: "    ReactAndroid::reactnative\n    ReactAndroid::jsi\n    c++_shared",
  },
  {
    file: "node_modules/react-native-keyboard-controller/android/src/main/jni/CMakeLists.txt",
    anchor: "    ReactAndroid::reactnative\n    ReactAndroid::jsi\n    fbjni::fbjni",
    replacement:
      "    ReactAndroid::reactnative\n    ReactAndroid::jsi\n    fbjni::fbjni\n    c++_shared",
  },
];

for (const patch of patches) {
  const filePath = path.join(__dirname, "..", patch.file);

  if (!fs.existsSync(filePath)) {
    continue;
  }

  const source = fs.readFileSync(filePath, "utf8");

  if (source.includes(patch.replacement)) {
    continue;
  }

  if (!source.includes(patch.anchor)) {
    throw new Error(`Could not patch ${patch.file}: anchor not found`);
  }

  fs.writeFileSync(filePath, source.replace(patch.anchor, patch.replacement));
}
