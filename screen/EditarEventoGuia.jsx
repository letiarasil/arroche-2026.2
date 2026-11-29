import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  Platform,
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../constants/colors';
import { auth } from '../services/firebase';
import { useAuth } from '../contexts/AuthContext';
import { updateGuideTrail, getTrailById } from '../services/trailService';
import { uploadImageToCloudinary } from '../services/cloudinaryService';
import { resolveTrailImage, extractRawTrailImage } from '../services/trailImages';
import { formatAndValidateDateInput, formatAndValidateTimeInput, isValidDateString, isValidTimeString } from '../utils/dateValidation';
import MenuGuia from '../components/MenuGuia';

function isLocalUri(value) {
  return (
    typeof value === 'string' &&
    (value.startsWith('file://') ||
      value.startsWith('content://') ||
      value.startsWith('ph://') ||
      value.startsWith('assets-library://') ||
      value.startsWith('blob:') ||
      value.startsWith('data:'))
  );
}

export default function EditarEventoGuia({ navigation, route }) {
  const { user, userProfile, guideProfile, isLoggedIn, isGuide, loading: authLoading } = useAuth();
  const guideUid = auth.currentUser?.uid || user?.uid || user?.id || 'guide_default';
  const guideName = guideProfile?.name || userProfile?.name || 'Guia profissional';

  // Proteção de rota e regra de negócio: apenas Guias autenticados podem editar eventos
  useEffect(() => {
    if (authLoading || !isLoggedIn) return;

    if (!isGuide) {
      Alert.alert(
        'Acesso Restrito',
        'Apenas guias credenciados têm permissão para editar eventos.',
        [
          {
            text: 'OK',
            onPress: () => {
              if (navigation?.canGoBack()) {
                navigation.goBack();
              } else {
                navigation?.replace('Trilhas');
              }
            },
          },
        ]
      );
    }
  }, [authLoading, isLoggedIn, isGuide, navigation]);

  const initialItem = route?.params?.item;
  const trailId = route?.params?.trailId || initialItem?.id;

  const [coverImageUri, setCoverImageUri] = useState(null);
  const [galleryUris, setGalleryUris] = useState([]);
  const [trailName, setTrailName] = useState(initialItem?.title || initialItem?.name || '');
  const [description, setDescription] = useState(initialItem?.description || '');
  const [difficulty, setDifficulty] = useState(initialItem?.difficulty || 'Fácil');
  const [departureLocation, setDepartureLocation] = useState(initialItem?.departureLocation || '');
  const [date, setDate] = useState(initialItem?.date || '');
  const [departureTime, setDepartureTime] = useState(initialItem?.departureTime || '');
  const [distanceKm, setDistanceKm] = useState(
    initialItem?.distance ? String(initialItem.distance).replace('km', '').trim() : ''
  );
  const [duration, setDuration] = useState(initialItem?.duration || '');
  const [capacity, setCapacity] = useState(String(initialItem?.capacity || initialItem?.totalSpots || '12'));
  const [price, setPrice] = useState(String(initialItem?.price || '10.00'));

  const [isSaving, setIsSaving] = useState(false);
  const [loadingInitial, setLoadingInitial] = useState(!initialItem);

  const checkOwnership = (itemData) => {
    if (!itemData) return false;
    const currentUid = auth.currentUser?.uid || user?.uid || user?.id;
    const currentGuideName = (guideProfile?.name || userProfile?.name || '').trim().toLowerCase();
    const trailGuideId = itemData.guideId;
    const trailAuthor = (itemData.author || '').trim().toLowerCase();
    const trailGuideName = (itemData.guideName || '').trim().toLowerCase();

    const matchesUid = Boolean(currentUid && trailGuideId && trailGuideId === currentUid);
    const matchesAuthor = Boolean(currentGuideName && trailAuthor && trailAuthor === currentGuideName);
    const matchesGuideName = Boolean(currentGuideName && trailGuideName && trailGuideName === currentGuideName);

    if (!matchesUid && !matchesAuthor && !matchesGuideName) {
      Alert.alert(
        'Permissão Negada',
        'Você só tem permissão para editar eventos criados por você.',
        [{ text: 'OK', onPress: () => navigation?.goBack() }]
      );
      return false;
    }
    return true;
  };

  useEffect(() => {
    async function loadData() {
      const extractGalleryList = (source) => {
        if (!source) return [];
        if (Array.isArray(source.galleryUrls) && source.galleryUrls.length > 0) {
          return source.galleryUrls.map(extractRawTrailImage).filter(Boolean);
        }
        if (Array.isArray(source.photos) && source.photos.length > 0) {
          const coverRaw = extractRawTrailImage(
            source.imageUrl || source.image || source.coverImage || source.imageKey
          );
          return source.photos
            .filter((p) => p && !p.isUploadAction && p.id !== 'photo-cover')
            .map((p) => extractRawTrailImage(p.uri || p.imageUrl || p.imageKey || p.image))
            .filter((val) => Boolean(val) && val !== coverRaw);
        }
        return [];
      };

      if (initialItem) {
        if (!checkOwnership(initialItem)) return;
        const rawImg = extractRawTrailImage(
          initialItem.imageUrl ||
          initialItem.image ||
          initialItem.imageKey ||
          initialItem.coverImage
        );
        if (rawImg) {
          setCoverImageUri(rawImg);
        }
        const initialGallery = extractGalleryList(initialItem);
        if (initialGallery.length > 0) {
          setGalleryUris(initialGallery);
        }
        if (initialItem.date) {
          setDate(formatAndValidateDateInput(initialItem.date));
        }
        if (initialItem.departureTime) {
          setDepartureTime(formatAndValidateTimeInput(initialItem.departureTime));
        }
        if (trailId) {
          try {
            const latest = await getTrailById(trailId);
            if (latest) {
              const latestGallery = extractGalleryList(latest);
              if (latestGallery.length > 0) {
                setGalleryUris(latestGallery);
              }
            }
          } catch (_e) {}
        }
        return;
      }

      if (trailId) {
        setLoadingInitial(true);
        try {
          const fetched = await getTrailById(trailId);
          if (fetched) {
            if (!checkOwnership(fetched)) return;

            setTrailName(fetched.title || fetched.name || '');
            setDescription(fetched.description || '');
            setDifficulty(fetched.difficulty || 'Fácil');
            setDepartureLocation(fetched.departureLocation || '');
            setDate(formatAndValidateDateInput(fetched.date || ''));
            setDepartureTime(formatAndValidateTimeInput(fetched.departureTime || ''));
            setDistanceKm(fetched.distance ? String(fetched.distance).replace('km', '').trim() : '');
            setDuration(fetched.duration || '');
            setCapacity(String(fetched.capacity || fetched.totalSpots || '12'));
            setPrice(String(fetched.price || '10.00'));

            const fetchedImg = extractRawTrailImage(
              fetched.imageUrl ||
              fetched.image ||
              fetched.imageKey ||
              fetched.coverImage
            );
            if (fetchedImg) {
              setCoverImageUri(fetchedImg);
            }
            const fetchedGallery = extractGalleryList(fetched);
            if (fetchedGallery.length > 0) {
              setGalleryUris(fetchedGallery);
            }
          }
        } catch (_e) {
        } finally {
          setLoadingInitial(false);
        }
      }
    }
    loadData();
  }, [trailId, initialItem, guideUid, guideName]);

  const handlePickCoverImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria para alterar a foto.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setCoverImageUri(result.assets[0].uri);
      }
    } catch (_err) {
      Alert.alert('Erro', 'Não foi possível acessar a galeria de imagens.');
    }
  };

  const handlePickGalleryImages = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permissão necessária', 'Permita o acesso à galeria para adicionar fotos.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newUris = result.assets.map((a) => a.uri);
        setGalleryUris((prev) => [...prev, ...newUris]);
      }
    } catch (_err) {
      Alert.alert('Erro', 'Não foi possível selecionar fotos adicionais.');
    }
  };

  const handleRemoveGalleryImage = (index) => {
    setGalleryUris((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDateManualChange = (text) => {
    setDate(formatAndValidateDateInput(text));
  };

  const handleTimeManualChange = (text) => {
    setDepartureTime(formatAndValidateTimeInput(text));
  };

  const handleSalvarEdicao = async () => {
    if (!trailName.trim()) {
      Alert.alert('Campo Obrigatório', 'Informe o nome da trilha.');
      return;
    }

    if (!isValidDateString(date)) {
      Alert.alert('Data Inválida', 'Por favor, informe uma data válida no formato dia/mês/ano (ex: 27/10/2026).');
      return;
    }

    if (!isValidTimeString(departureTime)) {
      Alert.alert('Horário Inválido', 'Informe um horário válido entre 00:00 e 23:59 (ex: 07:30).');
      return;
    }

    setIsSaving(true);
    try {
      let finalImageUrl =
        coverImageUri ||
        initialItem?.imageUrl ||
        initialItem?.imageKey ||
        (typeof initialItem?.image === 'string' ? initialItem.image : initialItem?.image?.uri) ||
        null;

      if (isLocalUri(finalImageUrl)) {
        finalImageUrl = await uploadImageToCloudinary(finalImageUrl, `arroche/trails/${guideUid}`);
      }

      if (isLocalUri(finalImageUrl)) {
        throw new Error('A imagem não gerou uma URL pública.');
      }

      // Faz upload das imagens de galeria que ainda são URIs locais
      const galleryDownloadUrls = [];
      for (let i = 0; i < galleryUris.length; i++) {
        const gUri = galleryUris[i];
        if (isLocalUri(gUri)) {
          const url = await uploadImageToCloudinary(gUri, `arroche/trails/${guideUid}`);
          if (url) galleryDownloadUrls.push(url);
        } else if (gUri) {
          // URL remota já existente — mantém como está
          galleryDownloadUrls.push(gUri);
        }
      }

      const formattedDistance = distanceKm ? `${distanceKm} km` : distanceKm;

      await updateGuideTrail(trailId, guideUid, {
        title: trailName.trim(),
        name: trailName.trim(),
        description: description.trim(),
        difficulty: difficulty || 'Fácil',
        departureLocation: departureLocation.trim(),
        date: date.trim(),
        departureTime: departureTime.trim(),
        distance: formattedDistance,
        duration: duration.trim(),
        time: duration.trim(),
        capacity: parseInt(capacity.replace(/\D/g, ''), 10) || 12,
        totalSpots: parseInt(capacity.replace(/\D/g, ''), 10) || 12,
        price: parseFloat(price.replace('R$', '').replace(',', '.').trim()) || 0.0,
        image: finalImageUrl,
        imageUrl: finalImageUrl,
        galleryUrls: galleryDownloadUrls,
        guideName,
      });

      Alert.alert('Sucesso', 'Informações da trilha atualizadas com sucesso!', [
        {
          text: 'OK',
          onPress: () => {
            if (navigation?.canGoBack()) {
              navigation.goBack();
            } else {
              navigation.navigate('HomeGuia', { initialTab: 'cadastradas' });
            }
          },
        },
      ]);
    } catch (err) {
      console.error('Erro ao atualizar trilha:', err);
      Alert.alert(
        'Erro ao salvar trilha',
        err?.message || 'Não foi possível enviar a foto para o Cloudinary ou atualizar a trilha.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (authLoading || !isLoggedIn || !isGuide) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={{ marginTop: 12, color: '#6B7280', fontSize: 14 }}>
          Verificando permissões...
        </Text>
      </View>
    );
  }

  if (loadingInitial) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF9F6" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation?.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Feather name="chevron-left" size={28} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Editar Evento</Text>
        <View style={styles.headerRight} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.sectionTitle}>Detalhes da Trilha</Text>

          <Text style={styles.label}>Foto de Capa</Text>
          <TouchableOpacity
            style={styles.coverPreviewCard}
            activeOpacity={0.8}
            onPress={handlePickCoverImage}
          >
            {coverImageUri ? (
              <Image
                source={
                  coverImageUri.startsWith('http') || isLocalUri(coverImageUri)
                    ? { uri: coverImageUri }
                    : resolveTrailImage(coverImageUri)
                }
                style={styles.coverPreviewImage}
              />
            ) : (
              <View style={styles.uploadPlaceholder}>
                <Feather name="upload" size={18} color="#6B7280" />
                <Text style={styles.uploadText}>Selecionar foto da galeria</Text>
              </View>
            )}
            <View style={styles.coverChangeBtn}>
              <Feather name="refresh-cw" size={14} color="#111827" />
              <Text style={styles.coverChangeText}>Trocar foto</Text>
            </View>
          </TouchableOpacity>

          {/* Seção de fotos adicionais da galeria */}
          <Text style={styles.label}>Imagens da Trilha</Text>
          <TouchableOpacity
            style={styles.uploadBox}
            activeOpacity={0.8}
            onPress={handlePickGalleryImages}
          >
            <View style={styles.uploadPlaceholder}>
              <Feather name="image" size={18} color="#6B7280" />
              <Text style={styles.uploadText}>
                {galleryUris.length > 0
                  ? `Adicionar mais imagens (${galleryUris.length} selecionada${galleryUris.length > 1 ? 's' : ''})`
                  : 'Adicionar imagens da galeria'}
              </Text>
            </View>
          </TouchableOpacity>

          {galleryUris.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.galleryPreviewRow}
            >
              {galleryUris.map((uri, index) => (
                <View key={`${uri}_${index}`} style={styles.galleryThumbWrapper}>
                  <Image
                    source={
                      uri.startsWith('http') || isLocalUri(uri)
                        ? { uri }
                        : resolveTrailImage(uri)
                    }
                    style={styles.galleryThumbImage}
                  />
                  <TouchableOpacity
                    style={styles.galleryThumbDeleteBtn}
                    onPress={() => handleRemoveGalleryImage(index)}
                    activeOpacity={0.8}
                  >
                    <Feather name="x" size={12} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          <Text style={styles.label}>Nome da Trilha *</Text>
          <TextInput
            style={styles.input}
            placeholder="Nome da Trilha"
            placeholderTextColor="#9CA3AF"
            value={trailName}
            onChangeText={setTrailName}
          />

          <Text style={styles.label}>Descrição *</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Insira a descrição"
            placeholderTextColor="#9CA3AF"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          <Text style={styles.label}>Nível de Dificuldade *</Text>
          <View style={styles.difficultyContainer}>
            {['Fácil', 'Médio', 'Difícil'].map((lvl) => (
              <TouchableOpacity
                key={lvl}
                style={[
                  styles.difficultyOption,
                  difficulty === lvl && styles.difficultyOptionSelected,
                ]}
                onPress={() => setDifficulty(lvl)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.difficultyOptionText,
                    difficulty === lvl && styles.difficultyOptionTextSelected,
                  ]}
                >
                  {lvl}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Local de Saída *</Text>
          <TextInput
            style={styles.input}
            placeholder="Insira um local"
            placeholderTextColor="#9CA3AF"
            value={departureLocation}
            onChangeText={setDepartureLocation}
          />

          <View style={styles.rowInputs}>
            <View style={styles.halfCol}>
              <Text style={styles.label}>Data *</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#9CA3AF"
                value={date}
                onChangeText={handleDateManualChange}
                keyboardType="numeric"
                maxLength={10}
              />
            </View>

            <View style={styles.halfCol}>
              <Text style={styles.label}>Horário de Saída *</Text>
              <TextInput
                style={styles.input}
                placeholder="00:00"
                placeholderTextColor="#9CA3AF"
                value={departureTime}
                onChangeText={handleTimeManualChange}
                keyboardType="numeric"
                maxLength={5}
              />
            </View>
          </View>

          <View style={styles.rowInputs}>
            <View style={styles.halfCol}>
              <Text style={styles.label}>Distância</Text>
              <View style={styles.inputWithUnitContainer}>
                <TextInput
                  style={styles.inputInside}
                  placeholder="0.0"
                  placeholderTextColor="#9CA3AF"
                  value={distanceKm}
                  onChangeText={(text) => {
                    const clean = text.replace(/[^0-9.,]/g, '').replace(',', '.');
                    setDistanceKm(clean);
                  }}
                  keyboardType="decimal-pad"
                />
                <View style={styles.unitBadge}>
                  <Text style={styles.unitBadgeText}>km</Text>
                </View>
              </View>
            </View>

            <View style={styles.halfCol}>
              <Text style={styles.label}>Duração</Text>
              <TextInput
                style={styles.input}
                placeholder="Ex: 22 min ou 2h"
                placeholderTextColor="#9CA3AF"
                value={duration}
                onChangeText={setDuration}
              />
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 22 }]}>
            Detalhes das Inscrições
          </Text>

          <View style={styles.rowInputs}>
            <View style={styles.halfCol}>
              <Text style={styles.label}>Capacidade de Pessoas *</Text>
              <TextInput
                style={styles.input}
                placeholder="12"
                placeholderTextColor="#9CA3AF"
                value={capacity}
                onChangeText={(text) => setCapacity(text.replace(/\D/g, ''))}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.halfCol}>
              <Text style={styles.label}>Valor por pessoa *</Text>
              <View style={styles.inputWithCurrencyContainer}>
                <Text style={styles.currencyPrefix}>R$</Text>
                <TextInput
                  style={styles.inputInsideCurrency}
                  placeholder="0,00"
                  placeholderTextColor="#9CA3AF"
                  value={price}
                  onChangeText={(text) => {
                    const clean = text.replace(/[^0-9.,]/g, '').replace(',', '.');
                    setPrice(clean);
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.submitButton, isSaving && styles.submitButtonDisabled]}
            activeOpacity={0.88}
            onPress={handleSalvarEdicao}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.submitButtonText}>Salvar Alterações</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      <MenuGuia activeTab="Trilhas" navigation={navigation} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 20 : 40,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FAF9F6',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  headerRight: {
    width: 36,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginTop: 10,
    marginBottom: 6,
  },
  difficultyContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  difficultyOption: {
    flex: 1,
    paddingVertical: 10,
    marginHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyOptionSelected: {
    backgroundColor: '#2E7D32',
    borderColor: '#2E7D32',
  },
  difficultyOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  difficultyOptionTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    color: '#111827',
  },
  textArea: {
    height: 72,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  coverPreviewCard: {
    width: '100%',
    height: 140,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
  },
  coverPreviewImage: {
    width: '100%',
    height: '100%',
  },
  coverChangeBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  coverChangeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#111827',
  },
  uploadBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  uploadText: {
    fontSize: 13.5,
    color: '#6B7280',
    fontWeight: '500',
  },
  // Galeria de fotos adicionais
  galleryPreviewRow: {
    paddingVertical: 10,
    gap: 8,
  },
  galleryThumbWrapper: {
    position: 'relative',
    marginRight: 8,
  },
  galleryThumbImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#E5E7EB',
  },
  galleryThumbDeleteBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    borderRadius: 10,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
  },
  halfCol: {
    flex: 1,
  },
  inputWithUnitContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    height: 48,
    paddingLeft: 14,
    paddingRight: 10,
  },
  inputInside: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#111827',
  },
  unitBadge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  unitBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
  },
  inputWithCurrencyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    height: 48,
    paddingLeft: 14,
  },
  currencyPrefix: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginRight: 6,
  },
  inputInsideCurrency: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    color: '#111827',
  },
  submitButton: {
    backgroundColor: colors.primary,
    borderRadius: 25,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 26,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
