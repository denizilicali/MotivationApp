import React from 'react';
import { render } from '@testing-library/react-native';
import { MediaGallery } from '@/components/MediaGallery';

describe('MediaGallery', () => {
  it('renders nothing without media', () => {
    const { queryByTestId } = render(<MediaGallery media={[]} />);
    expect(queryByTestId('capsule-media-gallery')).toBeNull();
  });

  it('renders photos and videos', () => {
    const { getAllByTestId, getByTestId } = render(
      <MediaGallery
        media={[
          { id: '1', kind: 'image', mimeType: 'image/jpeg', sizeBytes: 1, url: 'https://x/a.jpg' },
          { id: '2', kind: 'video', mimeType: 'video/mp4', sizeBytes: 1, url: 'https://x/b.mp4' },
        ]}
      />
    );
    expect(getAllByTestId('capsule-image')).toHaveLength(1);
    expect(getByTestId('capsule-video')).toBeTruthy();
  });
});
