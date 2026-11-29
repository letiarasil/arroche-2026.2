import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../constants/colors';
import { useAuth } from '../contexts/AuthContext';
import Menu from '../components/Menu';
import MenuGuia from '../components/MenuGuia';

export default function Perfil({ navigation }) {
  const { logout, user, userProfile, guideProfile, isGuide, deleteAccount, reauthenticateAndDeleteAccount } = useAuth();

  const displayName =
    guideProfile?.name ||
    userProfile?.name ||
    user?.email?.split('@')[0] ||
    'Usuário';

  const userEmail = user?.email || userProfile?.email || 'email@exemplo.com';
  const roleLabel = isGuide ? 'Guia Profissional' : 'Trilheiro';

  // Estados de logout e exclusão de conta
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const showErrorFeedback = (title, message) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message);
  };

  const handleBack = () => {
    if (navigation?.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Trilhas');
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      setShowLogoutModal(false);
    } catch (err) {
      showErrorFeedback('Erro ao sair', err?.message || 'Não foi possível encerrar sua sessão.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleDeleteAccount = () => {
    setShowDeleteConfirmModal(true);
  };

  const handleConfirmInitialDelete = async () => {
    setShowDeleteConfirmModal(false);
    setIsDeleting(true);
    try {
      const result = await deleteAccount();
      if (result?.requiresReauth) {
        // Firebase exige reautenticação — abre o modal de senha
        setDeletePassword('');
        setDeleteError('');
        setShowDeleteModal(true);
      }
      // Se result?.success for true, resetLocalSession() já atualizou isLoggedIn = false
      // e o RootStack redireciona automaticamente para a tela Login.
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/requires-recent-login') {
        setDeletePassword('');
        setDeleteError('');
        setShowDeleteModal(true);
      } else {
        showErrorFeedback(
          'Erro ao excluir conta',
          err?.message || 'Não foi possível excluir a conta. Tente novamente mais tarde.'
        );
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDeleteWithPassword = async () => {
    if (!deletePassword.trim()) {
      setDeleteError('Informe sua senha para confirmar a exclusão.');
      return;
    }

    setIsDeleting(true);
    setDeleteError('');

    try {
      await reauthenticateAndDeleteAccount(deletePassword);
      setShowDeleteModal(false);
      // resetLocalSession() já encerrou a sessão e o RootStack exibe Login automaticamente.
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setDeleteError('Senha incorreta. Verifique e tente novamente.');
      } else if (code === 'auth/too-many-requests') {
        setDeleteError('Muitas tentativas. Aguarde alguns minutos antes de tentar novamente.');
      } else if (code === 'auth/missing-password') {
        setDeleteError('Informe sua senha atual para confirmar a exclusão.');
      } else if (code === 'auth/network-request-failed') {
        setDeleteError('Erro de conexão. Verifique sua internet e tente novamente.');
      } else {
        setDeleteError(err?.message || 'Não foi possível confirmar a exclusão. Tente novamente.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCancelDeleteModal = () => {
    setShowDeleteModal(false);
    setDeletePassword('');
    setDeleteError('');
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Header com botão de retorno e título centralizado */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
        >
          <Feather name="chevron-left" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>CONFIGURAÇÕES</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Resumo do Perfil */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.avatarContainer}>
            <Feather name="user" size={36} color={colors.primary} />
          </View>
          <Text style={styles.nameText}>{displayName}</Text>
          <Text style={styles.emailText}>{userEmail}</Text>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{roleLabel}</Text>
          </View>

          {isGuide && (
            <TouchableOpacity
              style={styles.guideProfileButton}
              onPress={() =>
                navigation?.navigate('PerfilGuia', {
                  guide: guideProfile,
                  guideId: user?.uid,
                })
              }
              activeOpacity={0.8}
            >
              <Feather
                name="eye"
                size={16}
                color={colors.primary}
                style={{ marginRight: 8 }}
              />
              <Text style={styles.guideProfileButtonText}>
                Visualizar meu perfil público
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Lista de Opções de Configurações */}
        <View style={styles.menuList}>
          {/* Opção 1: Dados pessoais */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation?.navigate('DadosPessoais')}
          >
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons
                name="file-document-outline"
                size={24}
                color="#111827"
              />
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>Dados pessoais</Text>
              <Text style={styles.itemSubtitle}>
                Minhas informações da conta
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Opção 2: Configuração de Notificação */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation?.navigate('ConfiguracaoNotificacao')}
          >
            <View style={styles.iconContainer}>
              <Feather name="bell" size={22} color="#111827" />
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>Configuração de Notificação</Text>
              <Text style={styles.itemSubtitle}>
                Gerenciar minhas notificações
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Opção 3: Ajuda */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation?.navigate('Ajuda')}
          >
            <View style={styles.iconContainer}>
              <Feather name="help-circle" size={22} color="#111827" />
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>Ajuda</Text>
              <Text style={styles.itemSubtitle}>Suporte</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>

          <View style={styles.divider} />

          {/* Opção 4: Sobre */}
          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => navigation?.navigate('Sobre')}
          >
            <View style={styles.iconContainer}>
              <Feather name="info" size={22} color="#111827" />
            </View>
            <View style={styles.itemTextCol}>
              <Text style={styles.itemTitle}>Sobre</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Botão Sair da Conta com confirmação */}
        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.7}
          onPress={handleLogout}
          disabled={isLoggingOut || isDeleting}
        >
          <Feather
            name="log-out"
            size={20}
            color="#EF4444"
            style={styles.logoutIcon}
          />
          <Text style={styles.logoutText}>Sair</Text>
        </TouchableOpacity>

        {/* Botão Excluir Conta */}
        <TouchableOpacity
          style={styles.deleteAccountButton}
          activeOpacity={0.7}
          onPress={handleDeleteAccount}
          disabled={isDeleting || isLoggingOut}
        >
          {isDeleting ? (
            <ActivityIndicator size="small" color="#EF4444" />
          ) : (
            <>
              <Feather
                name="trash-2"
                size={18}
                color="#EF4444"
                style={styles.logoutIcon}
              />
              <Text style={styles.deleteAccountText}>Excluir conta</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal de Confirmação de Logout */}
      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => !isLoggingOut && setShowLogoutModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconRow}>
              <Feather name="log-out" size={28} color="#EF4444" />
            </View>
            <Text style={styles.modalTitle}>Sair da Conta</Text>
            <Text style={styles.modalDescription}>
              Tem certeza que deseja encerrar sua sessão?
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowLogoutModal(false)}
                activeOpacity={0.8}
                disabled={isLoggingOut}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalDeleteButton, isLoggingOut && styles.modalDeleteButtonDisabled]}
                onPress={handleConfirmLogout}
                activeOpacity={0.8}
                disabled={isLoggingOut}
              >
                {isLoggingOut ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDeleteText}>Sair</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Confirmação Inicial de Exclusão */}
      <Modal
        visible={showDeleteConfirmModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconRow}>
              <Feather name="alert-triangle" size={28} color="#EF4444" />
            </View>
            <Text style={styles.modalTitle}>Excluir Conta</Text>
            <Text style={styles.modalDescription}>
              Tem certeza que deseja excluir sua conta permanentemente? Todos os seus dados serão removidos e essa ação não pode ser desfeita.
            </Text>

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setShowDeleteConfirmModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={handleConfirmInitialDelete}
                activeOpacity={0.8}
              >
                <Text style={styles.modalDeleteText}>Excluir</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de Reautenticação para Exclusão de Conta */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={handleCancelDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconRow}>
              <Feather name="alert-triangle" size={28} color="#EF4444" />
            </View>
            <Text style={styles.modalTitle}>Confirmar exclusão</Text>
            <Text style={styles.modalDescription}>
              Para excluir sua conta permanentemente, confirme sua senha atual.
              {'\n\n'}Esta ação é irreversível. Todos os seus dados, trilhas e histórico serão removidos.
            </Text>

            <TextInput
              style={[styles.modalInput, deleteError ? styles.modalInputError : null]}
              placeholder="Senha atual"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              value={deletePassword}
              onChangeText={(text) => {
                setDeletePassword(text);
                if (deleteError) setDeleteError('');
              }}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleConfirmDeleteWithPassword}
            />

            {deleteError ? (
              <Text style={styles.modalErrorText}>{deleteError}</Text>
            ) : null}

            <View style={styles.modalButtonRow}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={handleCancelDeleteModal}
                activeOpacity={0.8}
                disabled={isDeleting}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalDeleteButton, isDeleting && styles.modalDeleteButtonDisabled]}
                onPress={handleConfirmDeleteWithPassword}
                activeOpacity={0.8}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDeleteText}>Excluir permanentemente</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Menu Inferior correspondente ao perfil */}
      {isGuide ? (
        <MenuGuia activeTab="Perfil" navigation={navigation} />
      ) : (
        <Menu activeTab="Perfil" navigation={navigation} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF9F6',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 20 : 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    letterSpacing: 0.8,
  },
  headerRightPlaceholder: {
    width: 36,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  profileHeaderCard: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    marginBottom: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E5E7EB',
  },
  avatarContainer: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#EBF3ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  nameText: {
    fontSize: 19,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
    textAlign: 'center',
  },
  emailText: {
    fontSize: 13.5,
    color: '#6B7280',
    marginBottom: 10,
  },
  badge: {
    backgroundColor: '#EBF3ED',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  guideProfileButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 260,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.primary,
    marginTop: 14,
    backgroundColor: '#FFFFFF',
  },
  guideProfileButtonText: {
    color: colors.primary,
    fontWeight: '700',
    fontSize: 13.5,
  },
  menuList: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E5E7EB',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
  iconContainer: {
    width: 32,
    alignItems: 'flex-start',
    justifyContent: 'center',
    marginRight: 12,
  },
  itemTextCol: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  itemSubtitle: {
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginLeft: 64,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginTop: 24,
    marginHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  logoutIcon: {
    marginRight: 8,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#EF4444',
  },
  deleteAccountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginTop: 10,
    marginHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  deleteAccountText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#EF4444',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 28,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  modalIconRow: {
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 10,
  },
  modalDescription: {
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  modalInput: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    color: '#111827',
    marginBottom: 6,
  },
  modalInputError: {
    borderColor: '#EF4444',
  },
  modalErrorText: {
    fontSize: 12.5,
    color: '#EF4444',
    marginBottom: 14,
    marginLeft: 2,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  modalCancelButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  modalDeleteButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteButtonDisabled: {
    opacity: 0.65,
  },
  modalDeleteText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
