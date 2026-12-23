import { gql } from '@apollo/client/core';
import { gqlMutation, gqlQuery } from './client';
import { gqlMultipartMutate } from './multipart-mutate';

export type MediaObject = { bucket: string; key: string; size: number; lastModified: string | null; managed: boolean; referenced: boolean; kind: string; fileName: string | null };
const LIST = gql`query MediaLibrary { mediaContext { bucket root } mediaFindAll { bucket key size lastModified managed referenced kind fileName } }`;
const URL = gql`query MediaUrl($bucket: String!, $key: String!) { mediaFindUrl(bucket: $bucket, key: $key) }`;
const FOLDER = gql`mutation MediaFolder($parent: String!, $name: String!) { mediaCreateFolder(parent: $parent, name: $name) }`;
const DELETE = gql`mutation MediaDelete($key: String!) { mediaDelete(key: $key) }`;
const UPLOAD = gql`mutation MediaUpload($parent: String!, $file: Upload!) { mediaUpload(parent: $parent, file: $file) }`;

export const listMedia = () => gqlQuery<{ mediaContext: { bucket: string; root: string }; mediaFindAll: MediaObject[] }>(LIST);
export const mediaUrl = (bucket: string, key: string, silent = false) => gqlQuery<{ mediaFindUrl: string }>(URL, { bucket, key }, { silent });
export const createMediaFolder = (parent: string, name: string) => gqlMutation(FOLDER, { parent, name });
export const deleteMedia = (key: string) => gqlMutation(DELETE, { key });
export const uploadMedia = (parent: string, file: File) => gqlMultipartMutate({
  endpoint: String(useRuntimeConfig().public.graphqlEndpoint ?? '').trim(),
  accessToken: import.meta.client ? localStorage.getItem('accessToken') : null,
  query: UPLOAD, variables: { parent, file: null }, file, fileMapPath: 'variables.file',
});
