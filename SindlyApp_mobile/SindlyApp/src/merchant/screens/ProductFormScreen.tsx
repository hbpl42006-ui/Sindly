import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { extractApiError } from "../../api/errors";
import { colors, radius, spacing } from "../../theme/colors";
import {
  createProduct,
  deleteProduct,
  deleteProductImage,
  fetchCategories,
  updateProduct,
  uploadProductImage,
} from "../api";
import { CategoryOption, MerchantProduct } from "../types";
import { Button, Field, s } from "../ui";

const MAX_BYTES = 5 * 1024 * 1024;

export function ProductFormScreen() {
  const nav = useNavigation<any>();
  const route = useRoute<RouteProp<{ p: { product?: MerchantProduct } }, "p">>();
  const [editing, setEditing] = useState<MerchantProduct | undefined>(route.params?.product);

  const [name, setName] = useState(editing?.name ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [categoryId, setCategoryId] = useState<number | null>(editing?.category ?? null);
  const [variantName, setVariantName] = useState("1 kg");
  const [sku, setSku] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [categories, setCategories] = useState<CategoryOption[]>([]);

  const [picked, setPicked] = useState<{ uri: string; mime: string } | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    nav.setOptions({ title: editing ? "Edit product" : "Add product" });
    fetchCategories()
      .then((c) => {
        setCategories(c);
        if (!editing && c.length && categoryId === null) setCategoryId(c[0].id);
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const take = async (source: "library" | "camera") => {
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow access in your phone settings to add a product photo.");
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    };
    const res =
      source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if (a.fileSize && a.fileSize > MAX_BYTES) {
      setError("Image is too large. Maximum size is 5 MB.");
      return;
    }
    const mime = a.mimeType && /^image\/(jpeg|png|webp)$/.test(a.mimeType) ? a.mimeType : "image/jpeg";
    setError(null);
    setRemoveImage(false);
    setPicked({ uri: a.uri, mime });
  };

  const save = async () => {
    if (!name.trim()) return setError("Product name is required.");
    if (!editing) {
      if (!variantName.trim() || !sku.trim()) return setError("Variant name and SKU are required.");
      if (!price.trim() || isNaN(Number(price)) || Number(price) < 0) return setError("Enter a valid price.");
    }
    setBusy(true);
    setError(null);
    let saved: MerchantProduct | undefined = editing;
    try {
      if (editing) {
        saved = await updateProduct(editing.id, {
          name: name.trim(),
          description: description.trim(),
          category: categoryId,
        });
      } else {
        saved = await createProduct({
          name: name.trim(),
          description: description.trim(),
          category: categoryId,
          variant_name: variantName.trim(),
          sku: sku.trim(),
          price: price.trim(),
          stock: Math.max(0, Number(stock) || 0),
        });
      }
      if (picked) await uploadProductImage(saved.id, picked.uri, picked.mime);
      else if (editing && removeImage && editing.image_url) await deleteProductImage(saved.id);
      nav.goBack();
    } catch (e) {
      const msg = extractApiError(e);
      if (saved && !editing) {
        // Product exists now; switch to edit mode so a retry only re-uploads the image.
        setEditing(saved);
        setError(`Product saved, but the photo failed: ${msg} Fix it and tap Save again.`);
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!editing) return;
    Alert.alert("Delete product?", `"${editing.name}" will be removed.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteProduct(editing.id);
            nav.goBack();
          } catch (e) {
            setError(extractApiError(e, "Could not delete product."));
          }
        },
      },
    ]);
  };

  const shown = picked?.uri || (!removeImage && editing?.image_url) || null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
      <ScrollView style={s.screen} contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>Product photo</Text>
        <View style={[s.row, { marginBottom: spacing.lg }]}>
          <View
            style={{
              width: 110,
              height: 110,
              borderRadius: radius.card,
              backgroundColor: colors.skeleton,
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "center",
              marginRight: spacing.lg,
            }}
          >
            {shown ? <Image source={{ uri: shown }} style={{ width: 110, height: 110 }} /> : <Text style={{ color: colors.muted }}>No image</Text>}
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Button title="Choose from gallery" variant="ghost" onPress={() => take("library")} disabled={busy} />
            <Button title="Take photo" variant="ghost" onPress={() => take("camera")} disabled={busy} />
            {(picked || (editing?.image_url && !removeImage)) && (
              <TouchableOpacity
                onPress={() => (picked ? setPicked(null) : setRemoveImage(true))}
                disabled={busy}
              >
                <Text style={{ color: colors.danger, fontWeight: "600", textAlign: "center" }}>
                  {picked ? "Clear selection" : "Remove photo"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        <Field label="Product name *" value={name} onChangeText={setName} placeholder="e.g. Chicken Biryani" />
        <Field label="Description" value={description} onChangeText={setDescription} placeholder="Short description" multiline />

        <Text style={s.label}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: spacing.md }} contentContainerStyle={{ gap: 8 }}>
          {categories.map((c) => (
            <TouchableOpacity
              key={c.id}
              onPress={() => setCategoryId(c.id)}
              style={{
                paddingHorizontal: 14,
                paddingVertical: 9,
                borderRadius: radius.pill,
                backgroundColor: categoryId === c.id ? colors.primary : colors.surface,
                borderWidth: 1,
                borderColor: categoryId === c.id ? colors.primary : colors.border,
              }}
            >
              <Text style={{ color: categoryId === c.id ? colors.white : colors.ink, fontWeight: "600" }}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {!editing && (
          <>
            <Field label="Variant name *" value={variantName} onChangeText={setVariantName} placeholder="e.g. Full plate / 1 kg" />
            <Field label="SKU *" value={sku} onChangeText={setSku} autoCapitalize="characters" placeholder="e.g. BIRYANI-FULL" />
            <Field label="Price (₹) *" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0.00" />
            <Field label="Initial stock *" value={stock} onChangeText={setStock} keyboardType="number-pad" />
          </>
        )}
        {editing && <Text style={[s.body, { marginBottom: spacing.md }]}>Variants and stock are managed from the Products list.</Text>}

        {error && <Text style={s.error}>{error}</Text>}
        <Button title={editing ? "Save changes" : "Save product"} onPress={save} loading={busy} />
        {editing && (
          <View style={{ marginTop: spacing.md }}>
            <Button title="Delete product" variant="danger" onPress={remove} disabled={busy} />
          </View>
        )}
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
