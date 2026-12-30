export const getMetadata = (dataISO) => {
  const oggi = new Date().toISOString().split('T')[0];
  const isOggi = dataISO === oggi;

  return {
    data: dataISO,
    oggi: isOggi ? 'oggi' : null,
  };
};
