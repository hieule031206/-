export type MasterProduct = {
  id: string;
  imageUrl: string;
  sku: string;
  name: string;
  baseUnit: string;
  hasConversionUnit: boolean;
  convertedUnitName: string;
  conversionRatio: number;
  stock: number;
  mac: number;
  prices: {
    store: number;
    shopee: number;
    tiktok: number;
    facebook: number;
  };
  status: "active" | "inactive";
};

export type MasterPartner = {
  id: string;
  name: string;
  phone: string;
  address: string;
  orders: number;
  amount: number;
};

export const initialMasterProducts: MasterProduct[] = [
  {
    id: "p1",
    imageUrl: "https://example.com/products/bosch-gsb-550.jpg",
    sku: "BK-001",
    name: "Máy khoan Bosch GSB 550",
    baseUnit: "Cái",
    hasConversionUnit: false,
    convertedUnitName: "",
    conversionRatio: 1,
    stock: 8,
    mac: 950000,
    prices: { store: 1290000, shopee: 1230000, tiktok: 1245000, facebook: 1260000 },
    status: "active",
  },
  {
    id: "p2",
    imageUrl: "https://example.com/products/kim-dien-cmart.jpg",
    sku: "KD-002",
    name: "Kìm điện C-Mart 8 inch",
    baseUnit: "Cái",
    hasConversionUnit: false,
    convertedUnitName: "",
    conversionRatio: 1,
    stock: 15,
    mac: 90000,
    prices: { store: 145000, shopee: 139000, tiktok: 141000, facebook: 142000 },
    status: "active",
  },
  {
    id: "p3",
    imageUrl: "https://example.com/products/dinh-5-phan.jpg",
    sku: "DN-003",
    name: "Đinh 5 phân",
    baseUnit: "Cái",
    hasConversionUnit: true,
    convertedUnitName: "Hộp",
    conversionRatio: 24,
    stock: 72,
    mac: 38000,
    prices: { store: 55000, shopee: 52000, tiktok: 53000, facebook: 54000 },
    status: "active",
  },
];

export const initialCustomers: MasterPartner[] = [
  {
    id: "cus-1",
    name: "Nguyễn Văn A",
    phone: "0901234567",
    address: "Q. Bình Tân, TP.HCM",
    orders: 12,
    amount: 18500000,
  },
  {
    id: "cus-2",
    name: "Trần Thị B",
    phone: "0913444555",
    address: "TP. Biên Hòa, Đồng Nai",
    orders: 6,
    amount: 6400000,
  },
];

export const initialSuppliers: MasterPartner[] = [
  {
    id: "sup-1",
    name: "Công ty Kim Khí Minh An",
    phone: "02838889999",
    address: "Q. 12, TP.HCM",
    orders: 24,
    amount: 580000000,
  },
  {
    id: "sup-2",
    name: "NCC Thành Công",
    phone: "02839991111",
    address: "Dĩ An, Bình Dương",
    orders: 14,
    amount: 320000000,
  },
];
