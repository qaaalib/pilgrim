import React from 'react';
import { View, StyleSheet, useWindowDimensions, Platform } from 'react-native';

interface ResponsiveContainerProps {
  children: React.ReactNode;
  maxWidth?: number;
  style?: any;
  fullWidth?: boolean;
}

/**
 * ResponsiveContainer - Constrains content width on large screens
 * - On mobile: full width
 * - On web/tablet: centered with max-width
 */
export function ResponsiveContainer({ 
  children, 
  maxWidth = 600, 
  style,
  fullWidth = false 
}: ResponsiveContainerProps) {
  const { width } = useWindowDimensions();
  
  // Only apply max-width on web or large screens
  const isLargeScreen = Platform.OS === 'web' || width > 768;
  
  if (fullWidth || !isLargeScreen) {
    return <View style={[styles.container, style]}>{children}</View>;
  }
  
  return (
    <View style={styles.outerContainer}>
      <View style={[styles.container, { maxWidth }, style]}>
        {children}
      </View>
    </View>
  );
}

/**
 * ResponsiveGrid - Grid layout that adapts to screen size
 */
interface ResponsiveGridProps {
  children: React.ReactNode;
  minItemWidth?: number;
  gap?: number;
  style?: any;
}

export function ResponsiveGrid({ 
  children, 
  minItemWidth = 160, 
  gap = 12,
  style 
}: ResponsiveGridProps) {
  const { width } = useWindowDimensions();
  
  // Calculate number of columns based on screen width
  const containerWidth = Math.min(width - 32, 1200); // Account for padding
  const columns = Math.max(2, Math.floor(containerWidth / minItemWidth));
  const itemWidth = (containerWidth - (gap * (columns - 1))) / columns;
  
  return (
    <View style={[styles.grid, { gap }, style]}>
      {React.Children.map(children, (child) => (
        <View style={{ width: itemWidth, minWidth: minItemWidth - gap }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/**
 * useResponsive - Hook for responsive values
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  
  const isSmallScreen = width < 480;
  const isMediumScreen = width >= 480 && width < 768;
  const isLargeScreen = width >= 768 && width < 1024;
  const isXLargeScreen = width >= 1024;
  
  const isWeb = Platform.OS === 'web';
  const isMobile = Platform.OS === 'ios' || Platform.OS === 'android';
  
  // Get responsive value based on screen size
  const getResponsiveValue = <T,>(small: T, medium?: T, large?: T, xlarge?: T): T => {
    if (isXLargeScreen && xlarge !== undefined) return xlarge;
    if (isLargeScreen && large !== undefined) return large;
    if (isMediumScreen && medium !== undefined) return medium;
    return small;
  };
  
  return {
    width,
    height,
    isSmallScreen,
    isMediumScreen,
    isLargeScreen,
    isXLargeScreen,
    isWeb,
    isMobile,
    getResponsiveValue,
    // Convenience values for common layouts
    containerMaxWidth: isXLargeScreen ? 1200 : isLargeScreen ? 900 : 600,
    formMaxWidth: 480,
    cardWidth: isXLargeScreen ? 280 : isLargeScreen ? 240 : '48%',
    columns: isXLargeScreen ? 4 : isLargeScreen ? 3 : 2,
  };
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    alignItems: 'center',
    width: '100%',
  },
  container: {
    flex: 1,
    width: '100%',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});

export default ResponsiveContainer;
