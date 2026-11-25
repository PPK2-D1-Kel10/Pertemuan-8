import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { AlertBanner, AppModal, Button, Card, EmptyState, Icon, Input, LoadingState, Screen } from '@/components/UI';
import { useAuth } from '@/context/AuthContext';
import { createClass, deleteClass, subscribeClasses, updateClass } from '@/services/classService';
import { ds } from '@/styles/dashboard';
import type { PracticumClass } from '@/types';

export default function ClassesScreen() {
  const { user, isAssistant } = useAuth();
  const [classes, setClasses] = useState<PracticumClass[]>([]);
  const [loading, setLoading] = useState(isAssistant);
  const [errorMessage, setErrorMessage] = useState('');

  // Modals state
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [editModalClass, setEditModalClass] = useState<PracticumClass | null>(null);
  const [deleteModalClass, setDeleteModalClass] = useState<PracticumClass | null>(null);

  // Form inputs
  const [classNameInput, setClassNameInput] = useState('');
  const [practicumNameInput, setPracticumNameInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user || !isAssistant) {
      return;
    }

    const unsubscribe = subscribeClasses(
      (liveClasses) => {
        setClasses(liveClasses);
        setLoading(false);
      },
      undefined,
      (err) => {
        setErrorMessage(`Gagal memuat kelas: ${err.message}`);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, isAssistant]);

  const handleAddClass = async () => {
    if (!classNameInput.trim() || !practicumNameInput.trim()) {
      setErrorMessage('Isi nama kelas dan nama praktikum.');
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    try {
      await createClass({
        name: classNameInput.trim(),
        practicumName: practicumNameInput.trim(),
        assistantUid: user?.uid || 'asisten_demo',
        assistantName: user?.displayName || 'Asisten',
      });
      setClassNameInput('');
      setPracticumNameInput('');
      setAddModalVisible(false);
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menambahkan kelas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateClass = async () => {
    if (!editModalClass) return;
    if (!classNameInput.trim() || !practicumNameInput.trim()) {
      setErrorMessage('Isi nama kelas dan nama praktikum.');
      return;
    }
    setSubmitting(true);
    setErrorMessage('');
    try {
      await updateClass(editModalClass.id, {
        name: classNameInput.trim(),
        practicumName: practicumNameInput.trim(),
      });
      setEditModalClass(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal mengubah data kelas.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteClass = async () => {
    if (!deleteModalClass) return;
    setSubmitting(true);
    setErrorMessage('');
    try {
      await deleteClass(deleteModalClass.id);
      setDeleteModalClass(null);
    } catch (err: any) {
      setErrorMessage(err.message || 'Gagal menghapus kelas.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (c: PracticumClass) => {
    setEditModalClass(c);
    setClassNameInput(c.name);
    setPracticumNameInput(c.practicumName);
    setErrorMessage('');
  };

  if (!isAssistant) {
    return (
      <Screen title="Kelola Kelas" subtitle="Manajemen kelas praktikum.">
        <EmptyState message="Halaman manajemen kelas hanya dapat diakses oleh Asisten Praktikum." />
      </Screen>
    );
  }

  return (
    <Screen title="Kelola Kelas" subtitle="Buat, edit, dan pantau daftar kelas praktikum secara real-time.">
      <View style={ds.stats}>
        <View style={ds.stat}>
          <Text style={ds.statNumber}>{classes.length}</Text>
          <Text style={ds.statLabel}>Total Kelas Praktikum</Text>
        </View>
        <View style={[ds.stat, { justifyContent: 'center' }]}>
          <Button
            label="+ Tambah Kelas Baru"
            onPress={() => {
              setClassNameInput('');
              setPracticumNameInput('');
              setErrorMessage('');
              setAddModalVisible(true);
            }}
          />
        </View>
      </View>

      {errorMessage ? <AlertBanner type="error" message={errorMessage} /> : null}

      {loading ? <LoadingState message="Memuat daftar kelas..." /> : null}

      {!loading && classes.length ? (
        classes.map((cls) => (
          <Card key={cls.id}>
            <View style={ds.sessionHeader}>
              <View style={ds.iconButton}>
                <Icon name="library-outline" />
              </View>
              <View style={ds.grow}>
                <Text style={ds.cardTitle}>{cls.practicumName}</Text>
                <Text style={ds.small}>{cls.name}</Text>
              </View>
            </View>

            <View style={ds.wrap}>
              <Button label="Edit Kelas" variant="secondary" onPress={() => openEditModal(cls)} />
              <Button label="Hapus" variant="danger" onPress={() => setDeleteModalClass(cls)} />
              <Button label="Kelola Sesi" onPress={() => router.push('/schedule')} />
            </View>
          </Card>
        ))
      ) : !loading ? (
        <EmptyState message='Belum ada kelas praktikum. Tekan "+ Tambah Kelas Baru" untuk membuat kelas pertama.' />
      ) : null}

      {/* Add Class Modal */}
      <AppModal visible={addModalVisible} title="Tambah Kelas Praktikum Baru" onClose={() => setAddModalVisible(false)}>
        <Input
          label="Nama Praktikum"
          placeholder="Contoh: Praktikum Pemrograman Bergerak"
          value={practicumNameInput}
          onChangeText={setPracticumNameInput}
        />
        <Input
          label="Nama / Kode Kelas"
          placeholder="Contoh: Kelas A / Reguler Pagi"
          value={classNameInput}
          onChangeText={setClassNameInput}
        />
        <Button label="Simpan Kelas" onPress={handleAddClass} loading={submitting} disabled={submitting} />
        <Button label="Batal" variant="secondary" onPress={() => setAddModalVisible(false)} />
      </AppModal>

      {/* Edit Class Modal */}
      <AppModal visible={!!editModalClass} title="Edit Data Kelas Praktikum" onClose={() => setEditModalClass(null)}>
        <Input label="Nama Praktikum" value={practicumNameInput} onChangeText={setPracticumNameInput} />
        <Input label="Nama / Kode Kelas" value={classNameInput} onChangeText={setClassNameInput} />
        <Button label="Perbarui Data" onPress={handleUpdateClass} loading={submitting} disabled={submitting} />
        <Button label="Batal" variant="secondary" onPress={() => setEditModalClass(null)} />
      </AppModal>

      {/* Delete Confirmation Modal */}
      <AppModal visible={!!deleteModalClass} title="Hapus Kelas Praktikum?" onClose={() => setDeleteModalClass(null)}>
        <Text style={ds.subtitle}>
          Apakah Anda yakin ingin menghapus kelas &quot;{deleteModalClass?.name}&quot;? Kelas yang memiliki sesi praktikum tidak dapat dihapus.
        </Text>
        <Button label="Ya, Hapus Kelas" variant="danger" onPress={handleDeleteClass} loading={submitting} disabled={submitting} />
        <Button label="Batal" variant="secondary" onPress={() => setDeleteModalClass(null)} />
      </AppModal>
    </Screen>
  );
}
