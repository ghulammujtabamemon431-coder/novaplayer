import React, { useEffect, useState, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator, TextInput, Alert, ScrollView } from 'react-native';
import * as MediaLibrary from 'expo-media-library';
import { Video, Audio } from 'expo-av';
import * as Speech from 'expo-speech';
import * as Network from 'expo-network';
import Voice from '@react-native-voice/voice';

function getAutoFolder(name = '') {
  const n = name.toLowerCase();
  if (n.includes('naat') || n.includes('hamd') || n.includes('qawwali') || n.includes('noha') || n.includes('manqabat') || n.includes('naat sharif')) return '🕌 Naat';
  if (n.includes('tilawat') || n.includes('surah') || n.includes('quran') || n.includes('sura')) return '📖 Tilawat';
  if (n.includes('bhajan') || n.includes('aarti') || n.includes('kirtan') || n.includes('chalisa')) return '🕉️ Bhajan';
  if (n.includes('movie') || n.includes('full movie') || n.includes('film') || n.includes('koi mil gaya') || n.includes('bhikari') || n.includes('bhaikari')) return '🎬 Movies';
  if (n.includes('drama') || n.includes('episode') || n.includes('serial') || n.includes('aagosh')) return '📺 Drama';
  if (n.includes('song') || n.includes('gana') || n.includes('music') || n.includes('aashiq') || n.includes('arijit') || n.includes('vevo') || n.includes('bollywood')) return '🎵 Songs';
  if (n.includes('funny') || n.includes('comedy') || n.includes('status')) return '😂 Funny / Status';
  return '📁 Others';
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [tab, setTab] = useState('local');
  const [videos, setVideos] = useState([]);
  const [audios, setAudios] = useState([]);
  const [autoFolders, setAutoFolders] = useState({});
  const [selectedAuto, setSelectedAuto] = useState(null);
  const [search, setSearch] = useState('');
  const [playingVideo, setPlayingVideo] = useState(null);
  const [playingAudio, setPlayingAudio] = useState(null);
  const [sound, setSound] = useState(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [isLocked, setIsLocked] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const [agentListening, setAgentListening] = useState(false);
  const [agentText, setAgentText] = useState('Agent se bolo: Koi Mil Gaya chala do');
  const [loading, setLoading] = useState(true);
  const videoRef = useRef(null);

  useEffect(() => {
    setTimeout(() => setShowSplash(false), 2000);
    loadGallery();
    checkNet();
    Voice.onSpeechResults = onVoiceResult;
    return () => { Voice.destroy().then(Voice.removeAllListeners); if (sound) sound.unloadAsync(); };
  }, []);

  async function checkNet() {
    const net = await Network.getNetworkStateAsync();
    setIsOnline(net.isConnected);
  }

  async function loadGallery() {
    const { status } = await MediaLibrary.requestPermissionsAsync();
    if (status !== 'granted') { alert('Gallery ki ijazat dein'); setLoading(false); return; }
    const v = await MediaLibrary.getAssetsAsync({ mediaType: 'video', first: 1000, sortBy: 'creationTime' });
    const a = await MediaLibrary.getAssetsAsync({ mediaType: 'audio', first: 1000, sortBy: 'creationTime' });
    setVideos(v.assets); setAudios(a.assets);
    let folders = {};
    [...v.assets, ...a.assets].forEach(item => {
      const f = getAutoFolder(item.filename);
      if (!folders[f]) folders[f] = [];
      folders[f].push(item);
    });
    setAutoFolders(folders);
    setLoading(false);
  }

  async function startAgent() {
    if (!isOnline) { Alert.alert('Agent ke liye Data ON karo', 'Baki player offline chalega, sirf Agent ke liye internet chahiye'); return; }
    try {
      setAgentListening(true);
      Speech.speak('Ji, bolo kaun si video chalau?');
      await Voice.start('ur-PK');
    } catch (e) { setAgentListening(false); Alert.alert('Mic ki ijazat dein'); }
  }

  function onVoiceResult(e) {
    const text = e.value[0]?.toLowerCase() || '';
    setAgentText('Tumne bola: ' + text);
    setAgentListening(false);
    handleVoiceCommand(text);
  }

  function handleVoiceCommand(text) {
    if (text.includes('ruk') || text.includes('stop') || text.includes('band')) { setPlayingVideo(null); if (sound) sound.pauseAsync(); Speech.speak('Rok diya'); return; }
    if (text.includes('naat')) { playFromAuto('🕌 Naat'); return; }
    if (text.includes('song') || text.includes('gana')) { playFromAuto('🎵 Songs'); return; }
    if (text.includes('movie') || text.includes('film')) { playFromAuto('🎬 Movies'); return; }
    if (text.includes('drama')) { playFromAuto('📺 Drama'); return; }
    if (text.includes('bhajan')) { playFromAuto('🕉️ Bhajan'); return; }
    const found = [...videos, ...audios].find(v => {
      const name = v.filename.toLowerCase().replace(/_/g, ' ').replace(/-/g, ' ');
      return text.split(' ').some(w => w.length > 2 && name.includes(w));
    });
    if (found) {
      Speech.speak('Mil gayi, chala rahi hoon ' + found.filename);
      if (found.mediaType === 'video') { setPlayingVideo(found); setTab('local'); }
      else playAudio(found);
    } else { Speech.speak('Ye video gallery me nahi mili'); }
  }

  function playFromAuto(folderName) {
    const list = autoFolders[folderName];
    if (list && list.length > 0) {
      const first = list[0];
      Speech.speak(folderName + ' chala rahi hoon');
      if (first.mediaType === 'video') setPlayingVideo(first); else playAudio(first);
      setSelectedAuto(folderName); setTab('auto');
    } else Speech.speak('Is folder me kuch nahi hai');
  }

  async function playAudio(item) {
    try {
      if (sound) await sound.unloadAsync();
      const { sound: s } = await Audio.Sound.createAsync({ uri: item.uri });
      setSound(s); setPlayingAudio(item); setIsPlayingAudio(true);
      await s.playAsync();
    } catch (e) { alert('Audio nahi chala'); }
  }

  if (showSplash) return (
    <View style={styles.splash}>
      <View style={styles.logo}><Text style={styles.logoText}>N</Text></View>
      <Text style={styles.splashTitle}>NovaPlayer</Text>
      <Text style={styles.splashSub}>MX Jaisa • Auto Folder • AI Agent</Text>
    </View>
  );

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#7c3aed" /><Text style={{ color: '#fff' }}>Gallery load ho rahi hai...</Text></View>;

  const filteredVideos = videos.filter(v => v.filename.toLowerCase().includes(search.toLowerCase()));
  const filteredAudios = audios.filter(a => a.filename.toLowerCase().includes(search.toLowerCase()));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View><Text style={styles.headerTitle}>🎬 NovaPlayer</Text><Text style={styles.headerSub}>Mera Apna MX Player</Text></View>
        <TouchableOpacity onPress={startAgent} style={[styles.agentBtn, agentListening && { backgroundColor: 'red' }]}>
          <Text style={{ fontSize: 22 }}>🤖</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.agentText}>{agentListening ? '🎙️ Sun rahi hoon...' : agentText} {isOnline ? '🟢 Online' : '🔴 Offline'}</Text>
      <TextInput style={styles.search} placeholder="🔍 Search video / gaana..." placeholderTextColor="#aaa" value={search} onChangeText={setSearch} />
      {playingVideo && (
        <View>
          <Video ref={videoRef} source={{ uri: playingVideo.uri }} style={styles.videoPlayer} useNativeControls resizeMode="contain" shouldPlay rate={speed} />
          <Text style={styles.nowPlaying}>▶ {playingVideo.filename}</Text>
          <View style={styles.controls}>
            <TouchableOpacity onPress={() => videoRef.current?.setPositionAsync(0)} style={styles.cBtn}><Text style={styles.cText}>⏮ Start</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => { const ns = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; setSpeed(ns); videoRef.current?.setRateAsync(ns, true); }} style={styles.cBtn}><Text style={styles.cText}>Speed {speed}x</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => setIsLocked(!isLocked)} style={styles.cBtn}><Text style={styles.cText}>{isLocked ? '🔒 Locked' : '🔓 Lock'}</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => setPlayingVideo(null)} style={[styles.cBtn, { backgroundColor: '#ef4444' }]}><Text style={styles.cText}>✖ Band</Text></TouchableOpacity>
          </View>
        </View>
      )}
      {tab === 'auto' && (
        <ScrollView>
          <Text style={styles.sectionTitle}>✨ Auto Folders - Khud Bane Hue</Text>
          {Object.keys(autoFolders).map(folder => (
            <TouchableOpacity key={folder} style={styles.folderCard} onPress={() => setSelectedAuto(selectedAuto === folder ? null : folder)}>
              <Text style={styles.folderName}>{folder}</Text>
              <Text style={styles.folderCount}>{autoFolders[folder].length} files</Text>
              {selectedAuto === folder && autoFolders[folder].map(item => (
                <TouchableOpacity key={item.id} style={styles.subItem} onPress={() => item.mediaType === 'video' ? setPlayingVideo(item) : playAudio(item)}>
                  <Text style={styles.subText} numberOfLines={1}>{item.filename}</Text><Text style={{ color: '#a78bfa' }}>▶</Text>
                </TouchableOpacity>
              ))}
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
      {tab === 'local' && (
        <FlatList data={filteredVideos} keyExtractor={i => i.id} numColumns={2}
          ListEmptyComponent={<Text style={styles.empty}>Koi video nahi mili</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.gridItem} onPress={() => setPlayingVideo(item)}>
              <View style={styles.thumbBox}><Text style={{ fontSize: 30 }}>🎬</Text></View>
              <Text style={styles.name} numberOfLines={2}>{item.filename}</Text>
              <Text style={styles.autoTag}>{getAutoFolder(item.filename)}</Text>
            </TouchableOpacity>
          )} />
      )}
      {tab === 'music' && (
        <FlatList data={filteredAudios} keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.musicItem} onPress={() => playAudio(item)}>
              <Text style={{ fontSize: 22 }}>🎵</Text>
              <View style={{ flex: 1, marginLeft: 10 }}><Text style={styles.name} numberOfLines={1}>{item.filename}</Text><Text style={styles.autoTag}>{getAutoFolder(item.filename)}</Text></View>
              <Text style={{ color: '#a78bfa' }}>{playingAudio?.id === item.id && isPlayingAudio ? '⏸' : '▶'}</Text>
            </TouchableOpacity>
          )} />
      )}
      {tab === 'me' && (
        <View style={styles.meBox}>
          <Text style={styles.sectionTitle}>Me - Settings</Text>
          <Text style={styles.meText}>• Private Folder (baad me lock lagayenge)</Text>
          <Text style={styles.meText}>• App Theme: Dark</Text>
          <Text style={styles.meText}>• Background Play: ON</Text>
          <Text style={styles.meText}>• Auto Folder: ON</Text>
          <Text style={styles.meText}>• AI Agent: {isOnline ? 'Online - Chal raha hai' : 'Offline - Data ON karo'}</Text>
        </View>
      )}
      {playingAudio && (
        <View style={styles.audioBar}><Text style={styles.audioName} numberOfLines={1}>🎵 {playingAudio.filename}</Text><TouchableOpacity onPress={() => playAudio(playingAudio)}><Text style={{ fontSize: 20, color: '#fff' }}>{isPlayingAudio ? '⏸' : '▶'}</Text></TouchableOpacity></View>
      )}
      {isOnline && (
        <View style={styles.adBox}><Text style={styles.adText}>📢 AD - Yahan tumhara AdMob ka Ishtihaar aayega (Data ON hai)</Text></View>
      )}
      <View style={styles.bottom}>
        <TouchableOpacity onPress={() => setTab('local')}><Text style={[styles.bottomText, tab === 'local' && styles.bottomActive]}>📁 Local</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('music')}><Text style={[styles.bottomText, tab === 'music' && styles.bottomActive]}>🎵 Music</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('auto')}><Text style={[styles.bottomText, tab === 'auto' && styles.bottomActive]}>✨ Auto</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => setTab('me')}><Text style={[styles.bottomText, tab === 'me' && styles.bottomActive]}>👤 Me</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: '#1a0033', justifyContent: 'center', alignItems: 'center' },
  logo: { width: 110, height: 110, borderRadius: 55, backgroundColor: '#7c3aed', justifyContent: 'center', alignItems: 'center' },
  logoText: { fontSize: 60, fontWeight: 'bold', color: '#fff' },
  splashTitle: { fontSize: 38, fontWeight: 'bold', color: '#fff', marginTop: 15 },
  splashSub: { color: '#d8b4fe' },
  container: { flex: 1, backgroundColor: '#0f0f1a', paddingTop: 45, paddingHorizontal: 12 },
  center: { flex: 1, backgroundColor: '#0f0f1a', justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#7c3aed', padding: 14, borderRadius: 15 },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: '#fff' },
  headerSub: { color: '#e9d5ff' },
  agentBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#1a0033', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#fff' },
  agentText: { color: '#d8b4fe', marginVertical: 8, fontSize: 12 },
  search: { backgroundColor: '#1e1e2e', color: '#fff', borderRadius: 12, padding: 12, marginBottom: 10 },
  videoPlayer: { width: '100%', height: 230, backgroundColor: 'black', borderRadius: 12 },
  nowPlaying: { color: '#fff', fontWeight: 'bold', marginVertical: 6 },
  controls: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  cBtn: { backgroundColor: '#1e1e2e', padding: 8, borderRadius: 8, flex: 1, marginHorizontal: 2, alignItems: 'center' },
  cText: { color: '#fff', fontSize: 12 },
  sectionTitle: { color: '#fff', fontWeight: 'bold', fontSize: 16, marginBottom: 10 },
  folderCard: { backgroundColor: '#1a1a2e', padding: 14, borderRadius: 12, marginBottom: 8 },
  folderName: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  folderCount: { color: '#aaa' },
  subItem: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#2e1065', padding: 10, borderRadius: 8, marginTop: 6 },
  subText: { color: '#fff', flex: 1 },
  gridItem: { flex: 1, backgroundColor: '#1a1a2e', margin: 4, padding: 10, borderRadius: 12 },
  thumbBox: { height: 80, backgroundColor: '#2e1065', borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  name: { color: '#fff', fontWeight: 'bold', marginTop: 6 },
  autoTag: { color: '#a78bfa', fontSize: 11 },
  musicItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1a1a2e', padding: 12, borderRadius: 12, marginBottom: 8 },
  empty: { color: '#aaa', textAlign: 'center', marginTop: 30 },
  meBox: { backgroundColor: '#1a1a2e', padding: 15, borderRadius: 12 },
  meText: { color: '#fff', marginVertical: 6 },
  audioBar: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#7c3aed', padding: 12, borderRadius: 12, marginTop: 8 },
  audioName: { color: '#fff', fontWeight: 'bold', flex: 1 },
  adBox: { backgroundColor: '#fef08a', padding: 10, borderRadius: 10, marginTop: 8, alignItems: 'center' },
  adText: { color: '#000', fontSize: 11, fontWeight: 'bold' },
  bottom: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#1e1e2e', padding: 14, borderRadius: 15, marginTop: 10, marginBottom: 10 },
  bottomText: { color: '#aaa', fontWeight: 'bold' },
  bottomActive: { color: '#a78bfa' }
});
