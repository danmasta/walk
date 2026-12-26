// Default ignore list
export const IGNORE = ['**/.git', '**/node_modules'];

// Byte order marks
// Note: Utf32le is checked before utf16le, since its mark starts with the same bytes
export const BOM = [
    ['utf8', [0xEF, 0xBB, 0xBF]],
    ['utf32be', [0x00, 0x00, 0xFE, 0xFF]],
    ['utf32le', [0xFF, 0xFE, 0x00, 0x00]],
    ['utf16be', [0xFE, 0xFF]],
    ['utf16le', [0xFF, 0xFE]],
    ['utf7', [0x2B, 0x2F, 0x76]],
    ['utf1', [0xF7, 0x64, 0x4C]],
    ['utfebcdic', [0xDD, 0x73, 0x66, 0x73]],
    ['scsu', [0x0E, 0xFE, 0xFF]],
    ['bocu1', [0xFB, 0xEE, 0x28]],
    ['gb18030', [0x84, 0x31, 0x95, 0x33]]
];

// File types, bit flags so they can be combined as a mask
export const FILETYPE = {
    UNKNOWN: 0,
    FILE: 1,
    DIR: 2,
    LINK: 4,
    FIFO: 8,
    SOCKET: 16,
    BLOCK: 32,
    CHAR: 64
};
