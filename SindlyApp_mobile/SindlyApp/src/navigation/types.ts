import { CustomerAddress, OnlinePaymentSession, OrderDetail } from "../types";

export type HomeStackParamList = {
  Home: undefined;
  ProductDetails: { productId: number };
  Search: undefined;
};

export type CartStackParamList = {
  CartHome: undefined;
  Checkout: undefined;
  OnlinePayment: { order: OrderDetail; session: OnlinePaymentSession };
  OrderConfirmation: { order: OrderDetail };
};

export type AccountStackParamList = {
  AccountHome: undefined;
  Login: undefined;
  EditProfile: undefined;
  Addresses: undefined;
  AddressForm: { address?: CustomerAddress };
  Orders: undefined;
  OrderDetail: { orderId: number };
  About: undefined;
  Help: undefined;
  WebPage: { title: string; url: string };
};

export type RootTabParamList = {
  HomeTab: undefined;
  CartTab: undefined;
  OrdersTab: undefined;
  AccountTab: undefined;
};
