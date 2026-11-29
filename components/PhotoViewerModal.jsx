import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Image,
  TouchableOpacity,
  Text,
  FlatList,
  StyleSheet,
  Dimensions,
  StatusBar,
  Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function PhotoViewerModal({
  visible = false,
  photos = [],
  initialIndex = 0,
  onClose,
}) {
  const flatListRef = useRef(null);
  const safePhotos = Array.isArray(photos) ? photos.filter((p) => p && p.image) : [];
  const clampedInitialIndex = Math.max(
    0,
    Math.min(initialIndex || 0, Math.max(0, safePhotos.length - 1))
  );
  const [currentIndex, setCurrentIndex] = useState(clampedInitialIndex);

  useEffect(() => {
    if (visible) {
      setCurrentIndex(clampedInitialIndex);
      setTimeout(() => {
        if (flatListRef.current && safePhotos.length > 0) {
          try {
            flatListRef.current.scrollToIndex({
              index: clampedInitialIndex,
              animated: false,
            });
          } catch (_e) {}
        }
      }, 50);
    }
  }, [visible, clampedInitialIndex, safePhotos.length]);

  const handleMomentumScrollEnd = (event) => {
    const offsetX = event?.nativeEvent?.contentOffset?.x || 0;
    const index = Math.round(offsetX / SCREEN_WIDTH);
    if (index >= 0 && index < safePhotos.length) {
      setCurrentIndex(index);
    }
  };

  const goToIndex = (nextIndex) => {
    if (nextIndex < 0 || nextIndex >= safePhotos.length) return;
    setCurrentIndex(nextIndex);
    flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
  };

  if (!visible || safePhotos.length === 0) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />

        {/* Barra superior com contador e botão fechar */}
        <View style={styles.topBar}>
          <Text style={styles.counterText}>
            {currentIndex + 1} / {safePhotos.length}
          </Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            activeOpacity={0.8}
            accessibilityLabel="Fechar visualização"
          >
            <Feather name="x" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Carrossel em tela cheia */}
        <FlatList
          ref={flatListRef}
          data={safePhotos}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item, idx) => String(item.id || idx)}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          renderItem={({ item }) => (
            <View style={styles.slide}>
              <Image
                source={item.image}
                style={styles.fullImage}
                resizeMode="contain"
              />
            </View>
          )}
        />

        {/* Setas laterais discretas para navegação */}
        {currentIndex > 0 && (
          <TouchableOpacity
            style={[styles.navArrow, styles.navArrowLeft]}
            onPress={() => goToIndex(currentIndex - 1)}
            activeOpacity={0.8}
          >
            <Feather name="chevron-left" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        {currentIndex < safePhotos.length - 1 && (
          <TouchableOpacity
            style={[styles.navArrow, styles.navArrowRight]}
            onPress={() => goToIndex(currentIndex + 1)}
            activeOpacity={0.8}
          >
            <Feather name="chevron-right" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    justifyContent: 'center',
  },
  topBar: {
    position: 'absolute',
    top: Platform.OS === 'android' ? (StatusBar.currentHeight || 20) + 12 : 48,
    left: 20,
    right: 20,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    overflow: 'hidden',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slide: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.82,
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 15,
  },
  navArrowLeft: {
    left: 12,
  },
  navArrowRight: {
    right: 12,
  },
});
