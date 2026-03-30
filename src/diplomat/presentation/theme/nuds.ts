import type { ThemeConfig } from 'antd';
import { theme } from 'antd';

const FONT_FAMILY = "NuSans, Graphik, 'Helvetica Neue', Helvetica, Arial, sans-serif";

const colors = {
  light: {
    gray: {
      '000': '#FFFFFF', '020': '#F0F1F5', '030': '#D8DAE0', '040': '#B7BAC3',
      '050': '#8F929D', '060': '#727683', '070': '#40424A', '080': '#23242A',
      '090': '#101013', '100': '#000000',
    },
    purple: {
      '010': '#F4E7FF', '020': '#E1C2FF', '030': '#CF8CFC', '040': '#AB4BEA',
      '050': '#820AD1', '060': '#6200A3', '070': '#480078', '080': '#330055',
      '090': '#23003A', '100': '#170027',
    },
    green: {
      '010': '#F5FBF7', '020': '#DCF1E4', '030': '#B3DFC5', '040': '#80C59C',
      '050': '#4AA46E', '060': '#1F7F45', '070': '#045B27', '080': '#023E1A',
      '090': '#012A12', '100': '#001E0D',
    },
    orange: {
      '010': '#FFFBF5', '020': '#FFEBD8', '030': '#FFCCA8', '040': '#FFA768',
      '050': '#FE7D21', '060': '#C95400', '070': '#963F00', '080': '#6B2D00',
      '090': '#481E00', '100': '#2D1300',
    },
    red: {
      '010': '#FFF1F0', '020': '#FFD2D0', '030': '#FEA3A0', '040': '#EE6863',
      '050': '#D72923', '060': '#A90700', '070': '#7C0600', '080': '#570400',
      '090': '#3B0300', '100': '#270200',
    },
  },
  dark: {
    gray: {
      '000': '#FFFFFF', '020': '#EDE9EE', '030': '#DEDAE0', '040': '#D7D1DA',
      '050': '#B9B0BD', '060': '#938997', '070': '#695F6D', '080': '#433B46',
      '090': '#241F26', '100': '#100D11',
    },
    purple: {
      '010': '#FCEFFF', '020': '#F6DBFF', '030': '#E9BFF9', '040': '#D39CE8',
      '050': '#B676CF', '060': '#8A5A9C', '070': '#603F6C', '080': '#3C2944',
      '090': '#211725', '100': '#0D0A0E',
    },
    green: {
      '010': '#E2F3E8', '020': '#C3E5D0', '030': '#9FCFB2', '040': '#76B18E',
      '050': '#4E8A66', '060': '#39634A', '070': '#243E2F', '080': '#142119',
      '090': '#080E0B', '100': '#020302',
    },
    orange: {
      '010': '#FFF9F7', '020': '#FCD8C8', '030': '#FABC99', '040': '#F7A76E',
      '050': '#DA8B57', '060': '#8E5233', '070': '#663722', '080': '#492719',
      '090': '#2C1810', '100': '#0F0806',
    },
    red: {
      '010': '#FFF0EF', '020': '#FFDEDC', '030': '#FDC2C0', '040': '#EE9F9C',
      '050': '#D77976', '060': '#A35E5B', '070': '#714341', '080': '#482C2A',
      '090': '#271918', '100': '#100B0A',
    },
  },
};

function buildTheme(isDark: boolean): ThemeConfig {
  const palette = isDark ? colors.dark : colors.light;

  return {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: palette.purple['060'],
      colorSuccess: palette.green['060'],
      colorWarning: palette.orange['060'],
      colorError: palette.red['060'],
      colorLink: palette.purple['050'],
      colorTextSecondary: palette.gray['060'],

      fontFamily: FONT_FAMILY,
      borderRadius: 8,
      fontSize: 14,
    },
    components: {
      Layout: {
        headerBg: isDark ? palette.purple['080'] : palette.purple['060'],
        headerColor: '#FFFFFF',
        headerPadding: '16px 24px',
        headerHeight: 56,
        siderBg: isDark ? palette.gray['090'] : palette.gray['020'],
        bodyBg: isDark ? undefined : '#FFFFFF',
      },
      Menu: {
        itemBg: 'transparent',
        subMenuItemBg: 'transparent',
        darkItemSelectedBg: palette.purple['050'],
      },
      Drawer: {
        colorBgElevated: isDark ? palette.purple['080'] : palette.purple['060'],
      },
      Collapse: {
        headerBg: isDark ? palette.gray['090'] : palette.gray['020'],
      },
      Steps: {
        colorSplit: palette.gray['040'],
      },
    },
  };
}

export { colors, FONT_FAMILY, buildTheme };
