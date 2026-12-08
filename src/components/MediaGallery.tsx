import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { CapsuleMedia } from '@/types/models';
import { colors, radii, spacing } from '@/theme';

function VideoItem({ url }: { url: string }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      player={player}
      style={styles.video}
      nativeControls
      contentFit="contain"
      testID="capsule-video"
    />
  );
}

/** Renders unlocked capsule attachments: photos inline, videos with native controls. */
export function MediaGallery({ media }: { media: CapsuleMedia[] }) {
  if (media.length === 0) return null;
  return (
    <View style={styles.container} testID="capsule-media-gallery">
      {media.map((item) =>
        item.kind === 'video' ? (
          <VideoItem key={item.id} url={item.url} />
        ) : (
          <Image
            key={item.id}
            source={{ uri: item.url }}
            style={styles.image}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            testID="capsule-image"
          />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, marginTop: spacing.md },
  image: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceMuted,
  },
  video: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radii.lg,
    backgroundColor: '#000',
  },
});
